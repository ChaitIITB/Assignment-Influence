const axios = require('axios');
const User = require('../models/User');
const Analytics = require('../models/Analytics');
const logger = require('../utils/logger');

class LinkedInService {
  constructor() {
    this.baseURL = 'https://api.linkedin.com/v2';
    this.authURL = 'https://www.linkedin.com/oauth/v2';
  }

  /**
   * Get LinkedIn OAuth authorization URL
   */
  getAuthorizationURL(state) {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: process.env.LINKEDIN_CLIENT_ID,
      redirect_uri: process.env.LINKEDIN_REDIRECT_URI,
      state: state,
      scope: 'r_liteprofile r_emailaddress w_member_social r_organization_social rw_organization_admin'
    });

    return `${this.authURL}/authorization?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(code) {
    try {
      const response = await axios.post(`${this.authURL}/accessToken`, {
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: process.env.LINKEDIN_REDIRECT_URI,
        client_id: process.env.LINKEDIN_CLIENT_ID,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET
      }, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      return response.data;
    } catch (error) {
      logger.error('LinkedIn token exchange error:', error.response?.data || error.message);
      throw new Error('Failed to exchange code for token');
    }
  }

  /**
   * Get user's LinkedIn profile
   */
  async getUserProfile(accessToken) {
    try {
      const [profileResponse, emailResponse] = await Promise.all([
        axios.get(`${this.baseURL}/people/~:(id,firstName,lastName,headline,summary,profilePicture(displayImage~:playableStreams))`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        }),
        axios.get(`${this.baseURL}/emailAddress?q=members&projection=(elements*(handle~))`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        })
      ]);

      const profile = profileResponse.data;
      const email = emailResponse.data.elements?.[0]?.['handle~']?.emailAddress;

      return {
        profileId: profile.id,
        firstName: profile.firstName?.localized?.[Object.keys(profile.firstName.localized)[0]],
        lastName: profile.lastName?.localized?.[Object.keys(profile.lastName.localized)[0]],
        headline: profile.headline?.localized?.[Object.keys(profile.headline.localized)[0]],
        summary: profile.summary?.localized?.[Object.keys(profile.summary.localized)[0]],
        email: email,
        profilePicture: profile.profilePicture?.displayImage?.elements?.[0]?.identifiers?.[0]?.identifier
      };
    } catch (error) {
      logger.error('LinkedIn profile fetch error:', error.response?.data || error.message);
      throw new Error('Failed to fetch LinkedIn profile');
    }
  }

  /**
   * Save LinkedIn credentials for user
   */
  async saveUserCredentials(userId, tokenData, profileData) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      user.linkedinProfile = {
        profileId: profileData.profileId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        tokenExpiry: new Date(Date.now() + (tokenData.expires_in * 1000)),
        profileUrl: `https://linkedin.com/in/${profileData.profileId}`,
        profilePicture: profileData.profilePicture,
        headline: profileData.headline,
        summary: profileData.summary
      };

      await user.save();
      logger.info(`LinkedIn credentials saved for user: ${userId}`);
      
      return user.linkedinProfile;
    } catch (error) {
      logger.error('Save LinkedIn credentials error:', error);
      throw error;
    }
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(userId) {
    try {
      const user = await User.findById(userId);
      if (!user?.linkedinProfile?.refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await axios.post(`${this.authURL}/accessToken`, {
        grant_type: 'refresh_token',
        refresh_token: user.linkedinProfile.refreshToken,
        client_id: process.env.LINKEDIN_CLIENT_ID,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET
      }, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      const tokenData = response.data;
      
      // Update user's tokens
      user.linkedinProfile.accessToken = tokenData.access_token;
      user.linkedinProfile.tokenExpiry = new Date(Date.now() + (tokenData.expires_in * 1000));
      
      if (tokenData.refresh_token) {
        user.linkedinProfile.refreshToken = tokenData.refresh_token;
      }

      await user.save();
      
      return tokenData.access_token;
    } catch (error) {
      logger.error('LinkedIn token refresh error:', error);
      throw new Error('Failed to refresh access token');
    }
  }

  /**
   * Get valid access token (refresh if needed)
   */
  async getValidAccessToken(userId) {
    try {
      const user = await User.findById(userId);
      if (!user?.linkedinProfile?.accessToken) {
        throw new Error('No LinkedIn access token found');
      }

      const now = new Date();
      const tokenExpiry = new Date(user.linkedinProfile.tokenExpiry);

      // If token expires in less than 5 minutes, refresh it
      if (tokenExpiry <= new Date(now.getTime() + 5 * 60 * 1000)) {
        return await this.refreshAccessToken(userId);
      }

      return user.linkedinProfile.accessToken;
    } catch (error) {
      logger.error('Get valid access token error:', error);
      throw error;
    }
  }

  /**
   * Publish post to LinkedIn
   */
  async publishPost(userId, content) {
    try {
      const accessToken = await this.getValidAccessToken(userId);
      const user = await User.findById(userId);

      const postData = {
        author: `urn:li:person:${user.linkedinProfile.profileId}`,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': {
            shareCommentary: {
              text: content.content
            },
            shareMediaCategory: 'NONE'
          }
        },
        visibility: {
          'com.linkedin.ugc.MemberNetworkVisibility': content.linkedinPost?.visibility?.toUpperCase() || 'PUBLIC'
        }
      };

      // Add media if present
      if (content.media && content.media.length > 0) {
        postData.specificContent['com.linkedin.ugc.ShareContent'].shareMediaCategory = 'IMAGE';
        postData.specificContent['com.linkedin.ugc.ShareContent'].media = content.media.map(media => ({
          status: 'READY',
          description: {
            text: media.filename || ''
          },
          media: media.url,
          title: {
            text: content.title || ''
          }
        }));
      }

      const response = await axios.post(`${this.baseURL}/ugcPosts`, postData, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0'
        }
      });

      const postId = response.data.id;
      const postUrl = `https://linkedin.com/feed/update/${postId}/`;

      logger.info(`Post published to LinkedIn: ${postId} for user: ${userId}`);

      return {
        postId,
        postUrl,
        response: response.data
      };
    } catch (error) {
      logger.error('LinkedIn publish post error:', error.response?.data || error.message);
      throw new Error('Failed to publish post to LinkedIn');
    }
  }

  /**
   * Get post analytics
   */
  async getPostAnalytics(userId, postId) {
    try {
      const accessToken = await this.getValidAccessToken(userId);

      // Get post statistics
      const statsResponse = await axios.get(
        `${this.baseURL}/socialActions/${postId}:(numComments,numLikes,numShares)`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'X-Restli-Protocol-Version': '2.0.0'
          }
        }
      );

      const stats = statsResponse.data;

      // Get post analytics (impressions, clicks, etc.)
      let analyticsData = {};
      try {
        const analyticsResponse = await axios.get(
          `${this.baseURL}/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${postId}&timeGranularity=DAY`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'X-Restli-Protocol-Version': '2.0.0'
            }
          }
        );
        
        if (analyticsResponse.data.elements && analyticsResponse.data.elements.length > 0) {
          const analytics = analyticsResponse.data.elements[0];
          analyticsData = {
            impressions: analytics.totalShareStatistics?.impressionCount || 0,
            clicks: analytics.totalShareStatistics?.clickCount || 0,
            reach: analytics.totalShareStatistics?.uniqueImpressionsCount || 0
          };
        }
      } catch (analyticsError) {
        logger.warn('Failed to fetch detailed analytics:', analyticsError.message);
      }

      return {
        likes: stats.numLikes || 0,
        comments: stats.numComments || 0,
        shares: stats.numShares || 0,
        impressions: analyticsData.impressions || 0,
        clicks: analyticsData.clicks || 0,
        reach: analyticsData.reach || 0,
        lastUpdated: new Date()
      };
    } catch (error) {
      logger.error('LinkedIn get analytics error:', error.response?.data || error.message);
      throw new Error('Failed to get post analytics');
    }
  }

  /**
   * Get user's connection count
   */
  async getConnectionCount(userId) {
    try {
      const accessToken = await this.getValidAccessToken(userId);

      const response = await axios.get(`${this.baseURL}/people/~:(numConnections)`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Restli-Protocol-Version': '2.0.0'
        }
      });

      return response.data.numConnections || 0;
    } catch (error) {
      logger.error('LinkedIn get connection count error:', error);
      return 0;
    }
  }

  /**
   * Get user's follower count
   */
  async getFollowerCount(userId) {
    try {
      const accessToken = await this.getValidAccessToken(userId);

      const response = await axios.get(`${this.baseURL}/networkSizes/urn:li:person:${userId}?edgeType=CompanyFollowedByMember`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Restli-Protocol-Version': '2.0.0'
        }
      });

      return response.data.firstDegreeSize || 0;
    } catch (error) {
      logger.error('LinkedIn get follower count error:', error);
      return 0;
    }
  }

  /**
   * Get industry insights and trends
   */
  async getIndustryInsights(industry, accessToken) {
    try {
      // This would typically require LinkedIn's Marketing API or specific industry endpoints
      // For now, return mock data structure
      return {
        industry,
        trends: [
          'Digital transformation',
          'Remote work strategies',
          'AI and automation',
          'Sustainability initiatives'
        ],
        topHashtags: [
          '#innovation',
          '#leadership',
          '#technology',
          '#growth'
        ],
        bestPostingTimes: [
          { day: 'tuesday', hour: 9 },
          { day: 'wednesday', hour: 14 },
          { day: 'thursday', hour: 11 }
        ],
        averageEngagementRate: 3.5
      };
    } catch (error) {
      logger.error('LinkedIn industry insights error:', error);
      return null;
    }
  }

  /**
   * Analyze competitor content
   */
  async analyzeCompetitors(competitors, accessToken) {
    try {
      // This would require specific competitor analysis endpoints
      // Return mock structure for now
      return competitors.map(competitor => ({
        name: competitor,
        avgPostFrequency: Math.floor(Math.random() * 5) + 1,
        avgEngagementRate: (Math.random() * 5).toFixed(1),
        topContentTypes: ['article', 'post', 'video'],
        recentTrends: ['AI', 'leadership', 'innovation']
      }));
    } catch (error) {
      logger.error('LinkedIn competitor analysis error:', error);
      return [];
    }
  }

  /**
   * Disconnect LinkedIn account
   */
  async disconnectAccount(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Clear LinkedIn profile data
      user.linkedinProfile = {
        profileId: null,
        accessToken: null,
        refreshToken: null,
        tokenExpiry: null,
        profileUrl: null,
        profilePicture: null,
        headline: null,
        summary: null
      };

      await user.save();
      logger.info(`LinkedIn account disconnected for user: ${userId}`);
      
      return true;
    } catch (error) {
      logger.error('LinkedIn disconnect error:', error);
      throw error;
    }
  }
}

module.exports = {
  linkedinService: new LinkedInService()
};

const express = require('express');
const { linkedinService } = require('../services/linkedinService');
const User = require('../models/User');
const logger = require('../utils/logger');

const router = express.Router();

// Get LinkedIn authorization URL
router.get('/auth', async (req, res) => {
  try {
    const state = `${req.user.userId}_${Date.now()}`;
    const authURL = linkedinService.getAuthorizationURL(state);
    
    res.json({
      success: true,
      authURL,
      state
    });
  } catch (error) {
    logger.error('LinkedIn auth URL error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate authorization URL'
    });
  }
});

// Handle LinkedIn OAuth callback
router.get('/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(`${process.env.CLIENT_URL}/dashboard?error=${error}`);
    }

    if (!code || !state) {
      return res.redirect(`${process.env.CLIENT_URL}/dashboard?error=missing_parameters`);
    }

    // Extract user ID from state
    const userId = state.split('_')[0];

    // Exchange code for token
    const tokenData = await linkedinService.exchangeCodeForToken(code);
    
    // Get user profile
    const profileData = await linkedinService.getUserProfile(tokenData.access_token);
    
    // Save credentials
    await linkedinService.saveUserCredentials(userId, tokenData, profileData);

    logger.info(`LinkedIn connected for user: ${userId}`);

    res.redirect(`${process.env.CLIENT_URL}/dashboard?connected=true`);
  } catch (error) {
    logger.error('LinkedIn callback error:', error);
    res.redirect(`${process.env.CLIENT_URL}/dashboard?error=connection_failed`);
  }
});

// Get LinkedIn profile status
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('linkedinProfile');
    
    if (!user?.linkedinProfile?.profileId) {
      return res.json({
        success: true,
        connected: false,
        profile: null
      });
    }

    // Try to get fresh connection and follower counts
    try {
      const [connections, followers] = await Promise.all([
        linkedinService.getConnectionCount(req.user.userId),
        linkedinService.getFollowerCount(user.linkedinProfile.profileId)
      ]);

      user.linkedinProfile.connections = connections;
      user.linkedinProfile.followers = followers;
      await user.save();
    } catch (refreshError) {
      logger.warn('Failed to refresh LinkedIn counts:', refreshError);
    }

    res.json({
      success: true,
      connected: true,
      profile: {
        profileId: user.linkedinProfile.profileId,
        profileUrl: user.linkedinProfile.profileUrl,
        profilePicture: user.linkedinProfile.profilePicture,
        headline: user.linkedinProfile.headline,
        summary: user.linkedinProfile.summary,
        connections: user.linkedinProfile.connections,
        followers: user.linkedinProfile.followers,
        tokenExpiry: user.linkedinProfile.tokenExpiry
      }
    });
  } catch (error) {
    logger.error('Get LinkedIn profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve LinkedIn profile'
    });
  }
});

// Update LinkedIn profile data
router.put('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    
    if (!user?.linkedinProfile?.accessToken) {
      return res.status(400).json({
        success: false,
        message: 'LinkedIn not connected'
      });
    }

    // Get fresh profile data from LinkedIn
    const accessToken = await linkedinService.getValidAccessToken(req.user.userId);
    const profileData = await linkedinService.getUserProfile(accessToken);

    // Update user profile
    user.linkedinProfile = {
      ...user.linkedinProfile,
      headline: profileData.headline,
      summary: profileData.summary,
      profilePicture: profileData.profilePicture
    };

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      profile: user.linkedinProfile
    });
  } catch (error) {
    logger.error('Update LinkedIn profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

// Disconnect LinkedIn account
router.delete('/disconnect', async (req, res) => {
  try {
    await linkedinService.disconnectAccount(req.user.userId);
    
    res.json({
      success: true,
      message: 'LinkedIn account disconnected successfully'
    });
  } catch (error) {
    logger.error('LinkedIn disconnect error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disconnect LinkedIn account'
    });
  }
});

// Test LinkedIn connection
router.get('/test-connection', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    
    if (!user?.linkedinProfile?.accessToken) {
      return res.json({
        success: false,
        connected: false,
        message: 'LinkedIn not connected'
      });
    }

    // Try to get a valid access token (this will refresh if needed)
    const accessToken = await linkedinService.getValidAccessToken(req.user.userId);
    
    // Test the connection by fetching basic profile info
    const profileData = await linkedinService.getUserProfile(accessToken);

    res.json({
      success: true,
      connected: true,
      message: 'LinkedIn connection is active',
      profileId: profileData.profileId
    });
  } catch (error) {
    logger.error('LinkedIn connection test error:', error);
    
    // If token is invalid, clear the connection
    try {
      await linkedinService.disconnectAccount(req.user.userId);
    } catch (disconnectError) {
      logger.error('Failed to disconnect invalid LinkedIn account:', disconnectError);
    }

    res.json({
      success: false,
      connected: false,
      message: 'LinkedIn connection is invalid'
    });
  }
});

// Get industry insights
router.get('/insights/:industry', async (req, res) => {
  try {
    const { industry } = req.params;
    const user = await User.findById(req.user.userId);
    
    if (!user?.linkedinProfile?.accessToken) {
      return res.status(400).json({
        success: false,
        message: 'LinkedIn not connected'
      });
    }

    const accessToken = await linkedinService.getValidAccessToken(req.user.userId);
    const insights = await linkedinService.getIndustryInsights(industry, accessToken);

    res.json({
      success: true,
      data: insights
    });
  } catch (error) {
    logger.error('LinkedIn insights error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get industry insights'
    });
  }
});

// Analyze competitors
router.post('/competitors/analyze', async (req, res) => {
  try {
    const { competitors } = req.body;
    
    if (!competitors || !Array.isArray(competitors)) {
      return res.status(400).json({
        success: false,
        message: 'Competitors array is required'
      });
    }

    const user = await User.findById(req.user.userId);
    
    if (!user?.linkedinProfile?.accessToken) {
      return res.status(400).json({
        success: false,
        message: 'LinkedIn not connected'
      });
    }

    const accessToken = await linkedinService.getValidAccessToken(req.user.userId);
    const analysis = await linkedinService.analyzeCompetitors(competitors, accessToken);

    res.json({
      success: true,
      data: analysis
    });
  } catch (error) {
    logger.error('LinkedIn competitor analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze competitors'
    });
  }
});

module.exports = router;

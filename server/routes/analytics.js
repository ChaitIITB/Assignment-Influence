const express = require('express');
const Analytics = require('../models/Analytics');
const Content = require('../models/Content');
const User = require('../models/User');
const logger = require('../utils/logger');

const router = express.Router();

// Get analytics overview
router.get('/overview', async (req, res) => {
  try {
    const { timeRange = '30d' } = req.query;
    
    // Calculate date range
    let startDate;
    switch (timeRange) {
      case '7d':
        startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
        break;
      case '1y':
        startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    // Get user's published content in the date range
    const publishedContent = await Content.find({
      userId: req.user.userId,
      status: 'published',
      'linkedinPost.publishedAt': { $gte: startDate },
      isActive: true
    });

    // Calculate totals
    const totals = publishedContent.reduce((acc, content) => {
      acc.impressions += content.analytics.impressions || 0;
      acc.likes += content.analytics.likes || 0;
      acc.comments += content.analytics.comments || 0;
      acc.shares += content.analytics.shares || 0;
      acc.clicks += content.analytics.clicks || 0;
      acc.reach += content.analytics.reach || 0;
      return acc;
    }, {
      impressions: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      reach: 0
    });

    // Calculate engagement rate
    const totalEngagements = totals.likes + totals.comments + totals.shares;
    const engagementRate = totals.impressions > 0 ? (totalEngagements / totals.impressions) * 100 : 0;

    // Calculate click-through rate
    const clickThroughRate = totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0;

    // Get top performing content
    const topContent = publishedContent
      .sort((a, b) => (b.analytics.engagementRate || 0) - (a.analytics.engagementRate || 0))
      .slice(0, 5)
      .map(content => ({
        id: content._id,
        title: content.title,
        contentType: content.contentType,
        publishedAt: content.linkedinPost.publishedAt,
        metrics: {
          impressions: content.analytics.impressions || 0,
          engagements: (content.analytics.likes || 0) + (content.analytics.comments || 0) + (content.analytics.shares || 0),
          engagementRate: content.analytics.engagementRate || 0
        }
      }));

    // Get daily analytics for chart
    const dailyAnalytics = await this.getDailyAnalytics(req.user.userId, startDate);

    res.json({
      success: true,
      data: {
        timeRange,
        totals: {
          ...totals,
          totalEngagements,
          engagementRate: Math.round(engagementRate * 100) / 100,
          clickThroughRate: Math.round(clickThroughRate * 100) / 100,
          totalPosts: publishedContent.length
        },
        topContent,
        dailyAnalytics,
        contentTypeBreakdown: this.getContentTypeBreakdown(publishedContent)
      }
    });
  } catch (error) {
    logger.error('Get analytics overview error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics overview'
    });
  }
});

// Get detailed analytics for specific content
router.get('/content/:contentId', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.contentId,
      userId: req.user.userId,
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    // Get detailed analytics from Analytics collection
    const detailedAnalytics = await Analytics.find({
      userId: req.user.userId,
      contentId: req.params.contentId
    }).sort({ date: -1 });

    // Get engagement timeline
    const engagementTimeline = detailedAnalytics.map(analytics => ({
      date: analytics.date,
      impressions: analytics.metrics.impressions,
      engagements: analytics.metrics.likes + analytics.metrics.comments + analytics.metrics.shares,
      engagementRate: analytics.metrics.engagementRate
    }));

    res.json({
      success: true,
      data: {
        content: {
          id: content._id,
          title: content.title,
          contentType: content.contentType,
          publishedAt: content.linkedinPost?.publishedAt,
          content: content.content
        },
        analytics: content.analytics,
        demographics: detailedAnalytics[0]?.demographics || {},
        engagementTimeline,
        sentimentAnalysis: detailedAnalytics[0]?.sentimentAnalysis || {},
        keywordPerformance: detailedAnalytics[0]?.keywordPerformance || []
      }
    });
  } catch (error) {
    logger.error('Get content analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve content analytics'
    });
  }
});

// Get audience insights
router.get('/audience', async (req, res) => {
  try {
    // Get latest analytics data
    const latestAnalytics = await Analytics.find({
      userId: req.user.userId,
      isProcessed: true
    })
    .sort({ date: -1 })
    .limit(10);

    if (latestAnalytics.length === 0) {
      return res.json({
        success: true,
        data: {
          demographics: {
            byLocation: [],
            byIndustry: [],
            byJobFunction: [],
            bySeniority: [],
            byCompanySize: []
          },
          engagement: {
            bestTimes: [],
            bestDays: []
          },
          growth: {
            followerGrowth: [],
            connectionGrowth: []
          }
        }
      });
    }

    // Aggregate demographics data
    const demographics = this.aggregateDemographics(latestAnalytics);
    
    // Get best posting times
    const bestTimes = this.getBestPostingTimes(latestAnalytics);

    res.json({
      success: true,
      data: {
        demographics,
        engagement: {
          bestTimes: bestTimes.hours,
          bestDays: bestTimes.days
        },
        growth: {
          followerGrowth: [], // Would be populated with historical data
          connectionGrowth: []
        }
      }
    });
  } catch (error) {
    logger.error('Get audience insights error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve audience insights'
    });
  }
});

// Get competitor analysis
router.get('/competitors', async (req, res) => {
  try {
    // Get latest competitor analytics
    const competitorData = await Analytics.find({
      userId: req.user.userId,
      competitorAnalysis: { $exists: true, $ne: [] }
    })
    .sort({ date: -1 })
    .limit(1);

    if (competitorData.length === 0) {
      return res.json({
        success: true,
        data: {
          competitors: [],
          benchmarking: {
            engagementRate: 0,
            postFrequency: 0,
            followerGrowth: 0
          }
        }
      });
    }

    const competitors = competitorData[0].competitorAnalysis || [];
    
    // Calculate benchmarking data
    const avgEngagementRate = competitors.reduce((sum, comp) => 
      sum + (comp.competitorMetrics?.avgEngagementRate || 0), 0) / competitors.length;
    
    const avgPostFrequency = competitors.reduce((sum, comp) => 
      sum + (comp.competitorMetrics?.postFrequency || 0), 0) / competitors.length;

    res.json({
      success: true,
      data: {
        competitors,
        benchmarking: {
          engagementRate: Math.round(avgEngagementRate * 100) / 100,
          postFrequency: Math.round(avgPostFrequency * 100) / 100,
          followerGrowth: 0 // Would be calculated from historical data
        }
      }
    });
  } catch (error) {
    logger.error('Get competitor analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve competitor analysis'
    });
  }
});

// Export analytics data
router.get('/export', async (req, res) => {
  try {
    const { format = 'json', timeRange = '30d' } = req.query;
    
    // Calculate date range
    let startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    if (timeRange === '7d') startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    if (timeRange === '90d') startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    if (timeRange === '1y') startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

    // Get analytics data
    const analyticsData = await Analytics.find({
      userId: req.user.userId,
      date: { $gte: startDate }
    }).sort({ date: -1 });

    // Get content data
    const contentData = await Content.find({
      userId: req.user.userId,
      status: 'published',
      'linkedinPost.publishedAt': { $gte: startDate },
      isActive: true
    });

    const exportData = {
      exportDate: new Date().toISOString(),
      timeRange,
      summary: {
        totalPosts: contentData.length,
        totalImpressions: contentData.reduce((sum, c) => sum + (c.analytics.impressions || 0), 0),
        totalEngagements: contentData.reduce((sum, c) => 
          sum + (c.analytics.likes || 0) + (c.analytics.comments || 0) + (c.analytics.shares || 0), 0)
      },
      content: contentData.map(c => ({
        id: c._id,
        title: c.title,
        contentType: c.contentType,
        publishedAt: c.linkedinPost?.publishedAt,
        analytics: c.analytics
      })),
      analytics: analyticsData
    };

    if (format === 'csv') {
      // Convert to CSV format
      const csv = this.convertToCSV(exportData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=analytics-${timeRange}.csv`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=analytics-${timeRange}.json`);
      res.json(exportData);
    }
  } catch (error) {
    logger.error('Export analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export analytics data'
    });
  }
});

// Helper methods
router.getDailyAnalytics = async function(userId, startDate) {
  const content = await Content.find({
    userId,
    status: 'published',
    'linkedinPost.publishedAt': { $gte: startDate },
    isActive: true
  });

  const dailyData = {};
  
  content.forEach(c => {
    const date = new Date(c.linkedinPost.publishedAt).toISOString().split('T')[0];
    if (!dailyData[date]) {
      dailyData[date] = { impressions: 0, engagements: 0, posts: 0 };
    }
    dailyData[date].impressions += c.analytics.impressions || 0;
    dailyData[date].engagements += (c.analytics.likes || 0) + (c.analytics.comments || 0) + (c.analytics.shares || 0);
    dailyData[date].posts += 1;
  });

  return Object.entries(dailyData)
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
};

router.getContentTypeBreakdown = function(content) {
  const breakdown = {};
  content.forEach(c => {
    if (!breakdown[c.contentType]) {
      breakdown[c.contentType] = { count: 0, impressions: 0, engagements: 0 };
    }
    breakdown[c.contentType].count += 1;
    breakdown[c.contentType].impressions += c.analytics.impressions || 0;
    breakdown[c.contentType].engagements += (c.analytics.likes || 0) + (c.analytics.comments || 0) + (c.analytics.shares || 0);
  });

  return Object.entries(breakdown).map(([type, data]) => ({
    type,
    ...data,
    avgEngagementRate: data.impressions > 0 ? (data.engagements / data.impressions) * 100 : 0
  }));
};

router.aggregateDemographics = function(analyticsData) {
  const demographics = {
    byLocation: {},
    byIndustry: {},
    byJobFunction: {},
    bySeniority: {},
    byCompanySize: {}
  };

  analyticsData.forEach(analytics => {
    if (analytics.demographics) {
      ['byLocation', 'byIndustry', 'byJobFunction', 'bySeniority', 'byCompanySize'].forEach(key => {
        if (analytics.demographics[key]) {
          analytics.demographics[key].forEach(item => {
            const name = item.location || item.industry || item.jobFunction || item.seniority || item.companySize;
            if (!demographics[key][name]) {
              demographics[key][name] = { count: 0, percentage: 0 };
            }
            demographics[key][name].count += item.count || 0;
            demographics[key][name].percentage += item.percentage || 0;
          });
        }
      });
    }
  });

  // Convert to array format and sort
  Object.keys(demographics).forEach(key => {
    demographics[key] = Object.entries(demographics[key])
      .map(([name, data]) => ({ [key.replace('by', '').toLowerCase()]: name, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10
  });

  return demographics;
};

router.getBestPostingTimes = function(analyticsData) {
  const hourlyData = {};
  const dailyData = {};

  analyticsData.forEach(analytics => {
    if (analytics.timeMetrics) {
      analytics.timeMetrics.hourlyBreakdown?.forEach(hour => {
        if (!hourlyData[hour.hour]) {
          hourlyData[hour.hour] = { impressions: 0, engagements: 0 };
        }
        hourlyData[hour.hour].impressions += hour.impressions || 0;
        hourlyData[hour.hour].engagements += hour.engagements || 0;
      });

      analytics.timeMetrics.dayOfWeekBreakdown?.forEach(day => {
        if (!dailyData[day.day]) {
          dailyData[day.day] = { impressions: 0, engagements: 0 };
        }
        dailyData[day.day].impressions += day.impressions || 0;
        dailyData[day.day].engagements += day.engagements || 0;
      });
    }
  });

  const bestHours = Object.entries(hourlyData)
    .map(([hour, data]) => ({
      hour: parseInt(hour),
      engagementRate: data.impressions > 0 ? (data.engagements / data.impressions) * 100 : 0
    }))
    .sort((a, b) => b.engagementRate - a.engagementRate)
    .slice(0, 5);

  const bestDays = Object.entries(dailyData)
    .map(([day, data]) => ({
      day: parseInt(day),
      dayName: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day],
      engagementRate: data.impressions > 0 ? (data.engagements / data.impressions) * 100 : 0
    }))
    .sort((a, b) => b.engagementRate - a.engagementRate);

  return { hours: bestHours, days: bestDays };
};

router.convertToCSV = function(data) {
  // Simple CSV conversion for content analytics
  const headers = ['Content ID', 'Title', 'Type', 'Published Date', 'Impressions', 'Likes', 'Comments', 'Shares', 'Engagement Rate'];
  const rows = data.content.map(c => [
    c.id,
    `"${c.title.replace(/"/g, '""')}"`,
    c.contentType,
    c.publishedAt,
    c.analytics.impressions || 0,
    c.analytics.likes || 0,
    c.analytics.comments || 0,
    c.analytics.shares || 0,
    c.analytics.engagementRate || 0
  ]);

  return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
};

module.exports = router;

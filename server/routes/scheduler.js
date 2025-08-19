const express = require('express');
const Content = require('../models/Content');
const { validateScheduling } = require('../middleware/validation');
const logger = require('../utils/logger');

const router = express.Router();

// Get all scheduled content
router.get('/scheduled', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sort = req.query.sort || 'scheduling.scheduledDate';

    const query = {
      userId: req.user.userId,
      status: 'scheduled',
      isActive: true,
      'scheduling.scheduledDate': { $gte: new Date() }
    };

    const total = await Content.countDocuments(query);
    const scheduledContent = await Content.find(query)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    res.json({
      success: true,
      data: {
        content: scheduledContent,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: limit
        }
      }
    });
  } catch (error) {
    logger.error('Get scheduled content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve scheduled content'
    });
  }
});

// Get calendar view of scheduled content
router.get('/calendar', async (req, res) => {
  try {
    const { month, year } = req.query;
    
    // Default to current month if not provided
    const targetMonth = month ? parseInt(month) - 1 : new Date().getMonth();
    const targetYear = year ? parseInt(year) : new Date().getFullYear();
    
    // Calculate date range for the month
    const startDate = new Date(targetYear, targetMonth, 1);
    const endDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59);

    const scheduledContent = await Content.find({
      userId: req.user.userId,
      status: 'scheduled',
      isActive: true,
      'scheduling.scheduledDate': {
        $gte: startDate,
        $lte: endDate
      }
    })
    .select('title contentType scheduling.scheduledDate scheduling.timezone')
    .sort('scheduling.scheduledDate');

    // Group by date
    const calendarData = {};
    scheduledContent.forEach(content => {
      const date = content.scheduling.scheduledDate.toISOString().split('T')[0];
      if (!calendarData[date]) {
        calendarData[date] = [];
      }
      calendarData[date].push({
        id: content._id,
        title: content.title,
        contentType: content.contentType,
        scheduledTime: content.scheduling.scheduledDate,
        timezone: content.scheduling.timezone
      });
    });

    res.json({
      success: true,
      data: {
        month: targetMonth + 1,
        year: targetYear,
        calendarData,
        totalScheduled: scheduledContent.length
      }
    });
  } catch (error) {
    logger.error('Get calendar data error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve calendar data'
    });
  }
});

// Schedule content
router.post('/:contentId/schedule', validateScheduling, async (req, res) => {
  try {
    const { scheduledDate, timezone, isRecurring, recurringPattern } = req.body;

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

    if (content.status === 'published') {
      return res.status(400).json({
        success: false,
        message: 'Cannot schedule already published content'
      });
    }

    // Update scheduling information
    content.status = 'scheduled';
    content.scheduling = {
      scheduledDate: new Date(scheduledDate),
      timezone,
      isRecurring,
      recurringPattern: isRecurring ? recurringPattern : undefined
    };

    await content.save();

    // If recurring, create future instances
    if (isRecurring && recurringPattern) {
      await this.createRecurringInstances(content, recurringPattern);
    }

    logger.info(`Content scheduled: ${content._id} for ${scheduledDate} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Content scheduled successfully',
      data: content
    });
  } catch (error) {
    logger.error('Schedule content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to schedule content'
    });
  }
});

// Update scheduled content
router.put('/:contentId/schedule', validateScheduling, async (req, res) => {
  try {
    const { scheduledDate, timezone, isRecurring, recurringPattern } = req.body;

    const content = await Content.findOne({
      _id: req.params.contentId,
      userId: req.user.userId,
      status: 'scheduled',
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Scheduled content not found'
      });
    }

    // Update scheduling information
    content.scheduling = {
      scheduledDate: new Date(scheduledDate),
      timezone,
      isRecurring,
      recurringPattern: isRecurring ? recurringPattern : undefined
    };

    await content.save();

    logger.info(`Scheduled content updated: ${content._id} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Schedule updated successfully',
      data: content
    });
  } catch (error) {
    logger.error('Update schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update schedule'
    });
  }
});

// Cancel scheduled content
router.delete('/:contentId/schedule', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.contentId,
      userId: req.user.userId,
      status: 'scheduled',
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Scheduled content not found'
      });
    }

    // Reset to draft status
    content.status = 'draft';
    content.scheduling = undefined;

    await content.save();

    logger.info(`Schedule cancelled for content: ${content._id} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Schedule cancelled successfully'
    });
  } catch (error) {
    logger.error('Cancel schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel schedule'
    });
  }
});

// Get upcoming posts (next 7 days)
router.get('/upcoming', async (req, res) => {
  try {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);

    const upcomingContent = await Content.find({
      userId: req.user.userId,
      status: 'scheduled',
      isActive: true,
      'scheduling.scheduledDate': {
        $gte: new Date(),
        $lte: nextWeek
      }
    })
    .sort('scheduling.scheduledDate')
    .limit(10);

    res.json({
      success: true,
      data: upcomingContent.map(content => ({
        id: content._id,
        title: content.title,
        contentType: content.contentType,
        scheduledDate: content.scheduling.scheduledDate,
        timezone: content.scheduling.timezone,
        isRecurring: content.scheduling.isRecurring
      }))
    });
  } catch (error) {
    logger.error('Get upcoming posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve upcoming posts'
    });
  }
});

// Get optimal posting times based on user's analytics
router.get('/optimal-times', async (req, res) => {
  try {
    const User = require('../models/User');
    const Analytics = require('../models/Analytics');
    
    const user = await User.findById(req.user.userId);
    
    // Get user's industry for general recommendations
    const industry = user.industry || 'general';
    
    // Get user's analytics to determine personal best times
    const userAnalytics = await Analytics.find({
      userId: req.user.userId,
      timeMetrics: { $exists: true }
    })
    .sort({ date: -1 })
    .limit(30); // Last 30 analytics entries

    let personalOptimalTimes = [];
    
    if (userAnalytics.length > 0) {
      // Analyze user's personal best times
      personalOptimalTimes = this.analyzePersonalOptimalTimes(userAnalytics);
    }

    // Industry-based recommendations (mock data - would come from research)
    const industryOptimalTimes = this.getIndustryOptimalTimes(industry);

    res.json({
      success: true,
      data: {
        personal: personalOptimalTimes,
        industry: industryOptimalTimes,
        recommendations: personalOptimalTimes.length > 0 ? personalOptimalTimes : industryOptimalTimes
      }
    });
  } catch (error) {
    logger.error('Get optimal times error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve optimal posting times'
    });
  }
});

// Bulk schedule multiple posts
router.post('/bulk-schedule', async (req, res) => {
  try {
    const { contentIds, scheduleConfig } = req.body;
    
    if (!contentIds || !Array.isArray(contentIds) || contentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Content IDs are required'
      });
    }

    const { startDate, interval, timezone = 'UTC' } = scheduleConfig;
    
    if (!startDate || !interval) {
      return res.status(400).json({
        success: false,
        message: 'Start date and interval are required'
      });
    }

    const results = [];
    let currentDate = new Date(startDate);

    for (let i = 0; i < contentIds.length; i++) {
      const content = await Content.findOne({
        _id: contentIds[i],
        userId: req.user.userId,
        isActive: true
      });

      if (content && content.status !== 'published') {
        content.status = 'scheduled';
        content.scheduling = {
          scheduledDate: new Date(currentDate),
          timezone,
          isRecurring: false
        };

        await content.save();
        
        results.push({
          contentId: content._id,
          title: content.title,
          scheduledDate: currentDate.toISOString(),
          success: true
        });

        // Increment date based on interval
        currentDate = this.addInterval(currentDate, interval);
      } else {
        results.push({
          contentId: contentIds[i],
          success: false,
          error: 'Content not found or already published'
        });
      }
    }

    logger.info(`Bulk scheduling completed for user: ${req.user.userId}, ${results.length} items processed`);

    res.json({
      success: true,
      message: 'Bulk scheduling completed',
      data: {
        scheduled: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results
      }
    });
  } catch (error) {
    logger.error('Bulk schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to bulk schedule content'
    });
  }
});

// Helper methods
router.createRecurringInstances = async function(originalContent, recurringPattern) {
  const { frequency, interval, daysOfWeek, endDate } = recurringPattern;
  const maxInstances = 52; // Limit to 52 instances to prevent excessive creation
  let instanceCount = 0;
  let currentDate = new Date(originalContent.scheduling.scheduledDate);

  while (instanceCount < maxInstances) {
    // Calculate next occurrence
    currentDate = this.getNextOccurrence(currentDate, frequency, interval, daysOfWeek);
    
    // Check if we've reached the end date
    if (endDate && currentDate > new Date(endDate)) {
      break;
    }

    // Check if we're too far in the future (1 year max)
    if (currentDate > new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)) {
      break;
    }

    // Create new content instance
    const newContent = new Content({
      userId: originalContent.userId,
      title: `${originalContent.title} (${instanceCount + 2})`,
      content: originalContent.content,
      contentType: originalContent.contentType,
      generationMethod: originalContent.generationMethod,
      aiModel: originalContent.aiModel,
      prompt: originalContent.prompt,
      hashtags: originalContent.hashtags,
      mentions: originalContent.mentions,
      targetAudience: originalContent.targetAudience,
      status: 'scheduled',
      scheduling: {
        scheduledDate: new Date(currentDate),
        timezone: originalContent.scheduling.timezone,
        isRecurring: false // Individual instances are not recursive
      }
    });

    await newContent.save();
    instanceCount++;
  }

  logger.info(`Created ${instanceCount} recurring instances for content: ${originalContent._id}`);
};

router.getNextOccurrence = function(currentDate, frequency, interval, daysOfWeek) {
  const nextDate = new Date(currentDate);

  switch (frequency) {
    case 'daily':
      nextDate.setDate(nextDate.getDate() + interval);
      break;
    
    case 'weekly':
      if (daysOfWeek && daysOfWeek.length > 0) {
        // Find next occurrence on specified days
        const currentDay = nextDate.getDay();
        const sortedDays = daysOfWeek.sort((a, b) => a - b);
        
        let nextDay = sortedDays.find(day => day > currentDay);
        if (!nextDay) {
          // Move to next week
          nextDay = sortedDays[0];
          nextDate.setDate(nextDate.getDate() + 7 * interval);
        }
        
        const daysToAdd = nextDay - currentDay;
        nextDate.setDate(nextDate.getDate() + daysToAdd);
      } else {
        nextDate.setDate(nextDate.getDate() + 7 * interval);
      }
      break;
    
    case 'monthly':
      nextDate.setMonth(nextDate.getMonth() + interval);
      break;
  }

  return nextDate;
};

router.analyzePersonalOptimalTimes = function(analytics) {
  const hourlyPerformance = {};
  const dailyPerformance = {};

  analytics.forEach(analytic => {
    if (analytic.timeMetrics) {
      analytic.timeMetrics.hourlyBreakdown?.forEach(hour => {
        if (!hourlyPerformance[hour.hour]) {
          hourlyPerformance[hour.hour] = { impressions: 0, engagements: 0, count: 0 };
        }
        hourlyPerformance[hour.hour].impressions += hour.impressions || 0;
        hourlyPerformance[hour.hour].engagements += hour.engagements || 0;
        hourlyPerformance[hour.hour].count += 1;
      });

      analytic.timeMetrics.dayOfWeekBreakdown?.forEach(day => {
        if (!dailyPerformance[day.day]) {
          dailyPerformance[day.day] = { impressions: 0, engagements: 0, count: 0 };
        }
        dailyPerformance[day.day].impressions += day.impressions || 0;
        dailyPerformance[day.day].engagements += day.engagements || 0;
        dailyPerformance[day.day].count += 1;
      });
    }
  });

  // Calculate engagement rates and find top times
  const optimalTimes = [];

  Object.entries(hourlyPerformance).forEach(([hour, data]) => {
    if (data.count > 2) { // Only consider hours with sufficient data
      const engagementRate = data.impressions > 0 ? (data.engagements / data.impressions) * 100 : 0;
      optimalTimes.push({
        type: 'hour',
        value: parseInt(hour),
        engagementRate,
        label: `${hour}:00`
      });
    }
  });

  Object.entries(dailyPerformance).forEach(([day, data]) => {
    if (data.count > 1) { // Only consider days with sufficient data
      const engagementRate = data.impressions > 0 ? (data.engagements / data.impressions) * 100 : 0;
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      optimalTimes.push({
        type: 'day',
        value: parseInt(day),
        engagementRate,
        label: dayNames[day]
      });
    }
  });

  return optimalTimes.sort((a, b) => b.engagementRate - a.engagementRate).slice(0, 10);
};

router.getIndustryOptimalTimes = function(industry) {
  // Industry-based optimal times (mock data - in reality, this would come from research)
  const industryTimes = {
    technology: [
      { type: 'hour', value: 9, label: '9:00 AM', reason: 'Start of work day' },
      { type: 'hour', value: 14, label: '2:00 PM', reason: 'Post-lunch productivity peak' },
      { type: 'day', value: 2, label: 'Tuesday', reason: 'Peak engagement day' },
      { type: 'day', value: 3, label: 'Wednesday', reason: 'Mid-week attention' }
    ],
    finance: [
      { type: 'hour', value: 8, label: '8:00 AM', reason: 'Market opening' },
      { type: 'hour', value: 16, label: '4:00 PM', reason: 'Market close analysis' },
      { type: 'day', value: 2, label: 'Tuesday', reason: 'Financial planning day' },
      { type: 'day', value: 4, label: 'Thursday', reason: 'End-of-week insights' }
    ],
    general: [
      { type: 'hour', value: 9, label: '9:00 AM', reason: 'Morning productivity' },
      { type: 'hour', value: 13, label: '1:00 PM', reason: 'Lunch break browsing' },
      { type: 'hour', value: 17, label: '5:00 PM', reason: 'End of workday' },
      { type: 'day', value: 2, label: 'Tuesday', reason: 'Highest engagement' },
      { type: 'day', value: 3, label: 'Wednesday', reason: 'Mid-week peak' }
    ]
  };

  return industryTimes[industry] || industryTimes.general;
};

router.addInterval = function(date, intervalConfig) {
  const newDate = new Date(date);
  const { type, value } = intervalConfig;

  switch (type) {
    case 'hours':
      newDate.setHours(newDate.getHours() + value);
      break;
    case 'days':
      newDate.setDate(newDate.getDate() + value);
      break;
    case 'weeks':
      newDate.setDate(newDate.getDate() + (value * 7));
      break;
    default:
      newDate.setDate(newDate.getDate() + 1); // Default to 1 day
  }

  return newDate;
};

module.exports = router;

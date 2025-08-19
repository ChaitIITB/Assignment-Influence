const cron = require('node-cron');
const Content = require('../models/Content');
const User = require('../models/User');
const { linkedinService } = require('./linkedinService');
const { aiService } = require('./aiService');
const logger = require('../utils/logger');

class SchedulerService {
  constructor() {
    this.jobs = new Map();
    this.isInitialized = false;
  }

  /**
   * Initialize the scheduler service
   */
  init() {
    if (this.isInitialized) {
      logger.warn('Scheduler service already initialized');
      return;
    }

    // Schedule content publishing job - runs every minute
    const publishJob = cron.schedule('* * * * *', async () => {
      await this.processScheduledContent();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // Analytics update job - runs every hour
    const analyticsJob = cron.schedule('0 * * * *', async () => {
      await this.updateAnalytics();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // Daily cleanup job - runs at 2 AM UTC
    const cleanupJob = cron.schedule('0 2 * * *', async () => {
      await this.dailyCleanup();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // User analytics aggregation - runs at 3 AM UTC
    const aggregationJob = cron.schedule('0 3 * * *', async () => {
      await this.aggregateUserAnalytics();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // Store jobs
    this.jobs.set('publish', publishJob);
    this.jobs.set('analytics', analyticsJob);
    this.jobs.set('cleanup', cleanupJob);
    this.jobs.set('aggregation', aggregationJob);

    // Start all jobs
    this.startAllJobs();
    
    this.isInitialized = true;
    logger.info('Scheduler service initialized successfully');
  }

  /**
   * Start all scheduled jobs
   */
  startAllJobs() {
    this.jobs.forEach((job, name) => {
      job.start();
      logger.info(`Started scheduled job: ${name}`);
    });
  }

  /**
   * Stop all scheduled jobs
   */
  stopAllJobs() {
    this.jobs.forEach((job, name) => {
      job.stop();
      logger.info(`Stopped scheduled job: ${name}`);
    });
  }

  /**
   * Process scheduled content for publishing
   */
  async processScheduledContent() {
    try {
      const now = new Date();
      const gracePeriod = new Date(now.getTime() + 60000); // 1 minute grace period

      // Find content scheduled for publishing
      const scheduledContent = await Content.find({
        status: 'scheduled',
        isActive: true,
        'scheduling.scheduledDate': {
          $lte: gracePeriod
        }
      }).populate('userId', 'linkedinProfile');

      logger.info(`Processing ${scheduledContent.length} scheduled content items`);

      for (const content of scheduledContent) {
        try {
          await this.publishScheduledContent(content);
        } catch (error) {
          logger.error(`Failed to publish content ${content._id}:`, error);
          
          // Mark content as failed
          content.status = 'failed';
          await content.save();
        }
      }
    } catch (error) {
      logger.error('Error processing scheduled content:', error);
    }
  }

  /**
   * Publish individual scheduled content
   */
  async publishScheduledContent(content) {
    try {
      // Check if user has valid LinkedIn connection
      const user = await User.findById(content.userId);
      if (!user?.linkedinProfile?.accessToken) {
        throw new Error('User does not have valid LinkedIn connection');
      }

      // Publish to LinkedIn
      const publishResult = await linkedinService.publishPost(content.userId, content);

      // Update content with LinkedIn post details
      content.status = 'published';
      content.linkedinPost = {
        postId: publishResult.postId,
        postUrl: publishResult.postUrl,
        publishedAt: new Date(),
        visibility: content.linkedinPost?.visibility || 'public'
      };

      await content.save();

      // Update user analytics
      user.analytics.totalPosts = (user.analytics.totalPosts || 0) + 1;
      await user.save();

      logger.info(`Successfully published scheduled content: ${content._id} for user: ${content.userId}`);

      // Schedule analytics collection for this post
      setTimeout(async () => {
        await this.collectPostAnalytics(content);
      }, 5 * 60 * 1000); // Collect initial analytics after 5 minutes

    } catch (error) {
      logger.error(`Error publishing content ${content._id}:`, error);
      throw error;
    }
  }

  /**
   * Collect analytics for a specific post
   */
  async collectPostAnalytics(content) {
    try {
      if (!content.linkedinPost?.postId) {
        return;
      }

      const analytics = await linkedinService.getPostAnalytics(
        content.userId,
        content.linkedinPost.postId
      );

      // Update content analytics
      content.analytics = {
        ...content.analytics,
        ...analytics,
        lastUpdated: new Date()
      };

      // Calculate engagement rate
      content.calculateEngagementRate();
      await content.save();

      logger.info(`Analytics updated for content: ${content._id}`);

    } catch (error) {
      logger.error(`Error collecting analytics for content ${content._id}:`, error);
    }
  }

  /**
   * Update analytics for all published content
   */
  async updateAnalytics() {
    try {
      // Get published content that needs analytics update
      const publishedContent = await Content.find({
        status: 'published',
        isActive: true,
        'linkedinPost.postId': { $exists: true },
        $or: [
          { 'analytics.lastUpdated': { $exists: false } },
          { 'analytics.lastUpdated': { $lt: new Date(Date.now() - 60 * 60 * 1000) } } // Older than 1 hour
        ]
      }).limit(50); // Process 50 at a time

      logger.info(`Updating analytics for ${publishedContent.length} content items`);

      for (const content of publishedContent) {
        try {
          await this.collectPostAnalytics(content);
          
          // Add small delay to respect API rate limits
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          logger.error(`Failed to update analytics for content ${content._id}:`, error);
        }
      }
    } catch (error) {
      logger.error('Error updating analytics:', error);
    }
  }

  /**
   * Daily cleanup tasks
   */
  async dailyCleanup() {
    try {
      logger.info('Starting daily cleanup tasks');

      // 1. Clean up old draft content (older than 30 days)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const oldDrafts = await Content.deleteMany({
        status: 'draft',
        createdAt: { $lt: thirtyDaysAgo },
        isActive: true
      });

      logger.info(`Cleaned up ${oldDrafts.deletedCount} old draft content items`);

      // 2. Clean up failed scheduled content (older than 7 days)
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const failedScheduled = await Content.updateMany({
        status: 'failed',
        'scheduling.scheduledDate': { $lt: sevenDaysAgo }
      }, {
        $set: { isActive: false }
      });

      logger.info(`Cleaned up ${failedScheduled.modifiedCount} failed scheduled content items`);

      // 3. Update user last activity tracking
      await this.updateUserActivity();

      // 4. Generate daily reports for premium users
      await this.generateDailyReports();

      logger.info('Daily cleanup tasks completed');

    } catch (error) {
      logger.error('Error during daily cleanup:', error);
    }
  }

  /**
   * Update user activity tracking
   */
  async updateUserActivity() {
    try {
      const activeUsers = await User.find({
        isActive: true,
        lastLogin: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Active in last 30 days
      });

      for (const user of activeUsers) {
        // Count published posts in last 30 days
        const recentPosts = await Content.countDocuments({
          userId: user._id,
          status: 'published',
          'linkedinPost.publishedAt': { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        });

        // Calculate total impressions and engagements
        const contentAnalytics = await Content.aggregate([
          {
            $match: {
              userId: user._id,
              status: 'published',
              isActive: true
            }
          },
          {
            $group: {
              _id: null,
              totalImpressions: { $sum: '$analytics.impressions' },
              totalLikes: { $sum: '$analytics.likes' },
              totalComments: { $sum: '$analytics.comments' },
              totalShares: { $sum: '$analytics.shares' }
            }
          }
        ]);

        if (contentAnalytics.length > 0) {
          const analytics = contentAnalytics[0];
          const totalEngagements = analytics.totalLikes + analytics.totalComments + analytics.totalShares;
          
          user.analytics = {
            ...user.analytics,
            totalPosts: user.analytics.totalPosts || 0,
            totalImpressions: analytics.totalImpressions || 0,
            totalEngagements: totalEngagements,
            averageEngagementRate: analytics.totalImpressions > 0 ? 
              (totalEngagements / analytics.totalImpressions) * 100 : 0,
            lastAnalyticsUpdate: new Date()
          };

          await user.save();
        }
      }

      logger.info(`Updated activity tracking for ${activeUsers.length} users`);

    } catch (error) {
      logger.error('Error updating user activity:', error);
    }
  }

  /**
   * Generate daily reports for premium users
   */
  async generateDailyReports() {
    try {
      const premiumUsers = await User.find({
        'subscription.plan': { $in: ['premium', 'enterprise'] },
        'subscription.isActive': true,
        isActive: true
      });

      for (const user of premiumUsers) {
        try {
          await this.generateUserDailyReport(user);
        } catch (error) {
          logger.error(`Failed to generate daily report for user ${user._id}:`, error);
        }
      }

      logger.info(`Generated daily reports for ${premiumUsers.length} premium users`);

    } catch (error) {
      logger.error('Error generating daily reports:', error);
    }
  }

  /**
   * Generate daily report for a specific user
   */
  async generateUserDailyReport(user) {
    try {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const startOfYesterday = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());
      const endOfYesterday = new Date(startOfYesterday.getTime() + 24 * 60 * 60 * 1000 - 1);

      // Get yesterday's published content
      const yesterdayContent = await Content.find({
        userId: user._id,
        status: 'published',
        'linkedinPost.publishedAt': {
          $gte: startOfYesterday,
          $lte: endOfYesterday
        },
        isActive: true
      });

      if (yesterdayContent.length === 0) {
        return; // No content published yesterday
      }

      // Calculate yesterday's metrics
      const metrics = yesterdayContent.reduce((acc, content) => {
        acc.posts += 1;
        acc.impressions += content.analytics.impressions || 0;
        acc.likes += content.analytics.likes || 0;
        acc.comments += content.analytics.comments || 0;
        acc.shares += content.analytics.shares || 0;
        return acc;
      }, { posts: 0, impressions: 0, likes: 0, comments: 0, shares: 0 });

      const totalEngagements = metrics.likes + metrics.comments + metrics.shares;
      const engagementRate = metrics.impressions > 0 ? (totalEngagements / metrics.impressions) * 100 : 0;

      // Store or send report (implementation depends on requirements)
      const report = {
        userId: user._id,
        date: yesterday,
        metrics: {
          ...metrics,
          totalEngagements,
          engagementRate: Math.round(engagementRate * 100) / 100
        },
        topContent: yesterdayContent
          .sort((a, b) => (b.analytics.engagementRate || 0) - (a.analytics.engagementRate || 0))
          .slice(0, 3)
          .map(c => ({
            title: c.title,
            engagementRate: c.analytics.engagementRate || 0,
            impressions: c.analytics.impressions || 0
          }))
      };

      // In a real implementation, you might save this to a Reports collection
      // or send it via email/notification service
      logger.info(`Generated daily report for user ${user._id}:`, JSON.stringify(report, null, 2));

    } catch (error) {
      logger.error(`Error generating daily report for user ${user._id}:`, error);
    }
  }

  /**
   * Aggregate user analytics daily
   */
  async aggregateUserAnalytics() {
    try {
      logger.info('Starting user analytics aggregation');

      const users = await User.find({ isActive: true });

      for (const user of users) {
        try {
          await this.aggregateUserData(user);
        } catch (error) {
          logger.error(`Failed to aggregate analytics for user ${user._id}:`, error);
        }
      }

      logger.info(`Completed analytics aggregation for ${users.length} users`);

    } catch (error) {
      logger.error('Error during analytics aggregation:', error);
    }
  }

  /**
   * Aggregate analytics data for a specific user
   */
  async aggregateUserData(user) {
    try {
      // Get all published content for the user
      const publishedContent = await Content.find({
        userId: user._id,
        status: 'published',
        isActive: true
      });

      if (publishedContent.length === 0) {
        return;
      }

      // Calculate aggregated metrics
      const aggregated = publishedContent.reduce((acc, content) => {
        acc.totalPosts += 1;
        acc.totalImpressions += content.analytics.impressions || 0;
        acc.totalLikes += content.analytics.likes || 0;
        acc.totalComments += content.analytics.comments || 0;
        acc.totalShares += content.analytics.shares || 0;
        acc.totalClicks += content.analytics.clicks || 0;
        acc.totalReach += content.analytics.reach || 0;
        return acc;
      }, {
        totalPosts: 0,
        totalImpressions: 0,
        totalLikes: 0,
        totalComments: 0,
        totalShares: 0,
        totalClicks: 0,
        totalReach: 0
      });

      const totalEngagements = aggregated.totalLikes + aggregated.totalComments + aggregated.totalShares;
      const averageEngagementRate = aggregated.totalImpressions > 0 ? 
        (totalEngagements / aggregated.totalImpressions) * 100 : 0;

      // Update user analytics
      user.analytics = {
        totalPosts: aggregated.totalPosts,
        totalImpressions: aggregated.totalImpressions,
        totalEngagements: totalEngagements,
        averageEngagementRate: Math.round(averageEngagementRate * 100) / 100,
        lastAnalyticsUpdate: new Date()
      };

      await user.save();

    } catch (error) {
      logger.error(`Error aggregating data for user ${user._id}:`, error);
    }
  }

  /**
   * Schedule a one-time job for specific content
   */
  scheduleContentPublication(contentId, scheduledDate) {
    try {
      const jobName = `publish_${contentId}`;
      
      // Remove existing job if it exists
      if (this.jobs.has(jobName)) {
        this.jobs.get(jobName).destroy();
        this.jobs.delete(jobName);
      }

      // Create new scheduled job
      const job = cron.schedule(this.dateToeCronExpression(scheduledDate), async () => {
        try {
          const content = await Content.findById(contentId);
          if (content && content.status === 'scheduled') {
            await this.publishScheduledContent(content);
          }
          
          // Clean up the job after execution
          this.jobs.delete(jobName);
          job.destroy();
        } catch (error) {
          logger.error(`Error in scheduled job ${jobName}:`, error);
        }
      }, {
        scheduled: true,
        timezone: 'UTC'
      });

      this.jobs.set(jobName, job);
      logger.info(`Scheduled content publication job: ${jobName} for ${scheduledDate}`);

    } catch (error) {
      logger.error(`Error scheduling content publication:`, error);
    }
  }

  /**
   * Convert date to cron expression
   */
  dateToCronExpression(date) {
    const d = new Date(date);
    return `${d.getMinutes()} ${d.getHours()} ${d.getDate()} ${d.getMonth() + 1} *`;
  }

  /**
   * Get scheduler status
   */
  getStatus() {
    return {
      initialized: this.isInitialized,
      activeJobs: Array.from(this.jobs.keys()),
      jobCount: this.jobs.size
    };
  }

  /**
   * Graceful shutdown
   */
  shutdown() {
    logger.info('Shutting down scheduler service');
    this.stopAllJobs();
    this.jobs.clear();
    this.isInitialized = false;
  }
}

module.exports = new SchedulerService();

const express = require('express');
const User = require('../models/User');
const { validateProfileUpdate, validatePasswordChange } = require('../middleware/validation');
const logger = require('../utils/logger');

const router = express.Router();

// Get user profile
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    logger.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user profile'
    });
  }
});

// Update user profile
router.put('/profile', validateProfileUpdate, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update user fields
    Object.assign(user, req.body);
    await user.save();

    // Remove password from response
    const userResponse = user.toObject();
    delete userResponse.password;

    logger.info(`User profile updated: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: userResponse
    });
  } catch (error) {
    logger.error('Update user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

// Change password
router.put('/password', validatePasswordChange, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isValidPassword = await user.comparePassword(currentPassword);
    if (!isValidPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    logger.info(`Password changed for user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    logger.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change password'
    });
  }
});

// Get user preferences
router.get('/preferences', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('preferences');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: user.preferences || {}
    });
  } catch (error) {
    logger.error('Get user preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve preferences'
    });
  }
});

// Update user preferences
router.put('/preferences', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update preferences
    user.preferences = {
      ...user.preferences,
      ...req.body
    };

    await user.save();

    logger.info(`User preferences updated: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Preferences updated successfully',
      data: user.preferences
    });
  } catch (error) {
    logger.error('Update user preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update preferences'
    });
  }
});

// Get user analytics summary
router.get('/analytics', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('analytics');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: user.analytics || {
        totalPosts: 0,
        totalImpressions: 0,
        totalEngagements: 0,
        averageEngagementRate: 0
      }
    });
  } catch (error) {
    logger.error('Get user analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics'
    });
  }
});

// Get user subscription info
router.get('/subscription', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('subscription');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: user.subscription || {
        plan: 'free',
        isActive: true
      }
    });
  } catch (error) {
    logger.error('Get user subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve subscription info'
    });
  }
});

// Update subscription
router.put('/subscription', async (req, res) => {
  try {
    const { plan, startDate, endDate } = req.body;
    const user = await User.findById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update subscription
    user.subscription = {
      ...user.subscription,
      plan,
      startDate: startDate ? new Date(startDate) : user.subscription.startDate,
      endDate: endDate ? new Date(endDate) : user.subscription.endDate,
      isActive: true
    };

    await user.save();

    logger.info(`Subscription updated for user: ${req.user.userId} to plan: ${plan}`);

    res.json({
      success: true,
      message: 'Subscription updated successfully',
      data: user.subscription
    });
  } catch (error) {
    logger.error('Update subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update subscription'
    });
  }
});

// Delete user account (soft delete)
router.delete('/account', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Soft delete user account
    user.isActive = false;
    await user.save();

    logger.info(`User account deleted: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    logger.error('Delete user account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete account'
    });
  }
});

// Get user dashboard data
router.get('/dashboard', async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get recent content count
    const Content = require('../models/Content');
    const recentContent = await Content.countDocuments({
      userId: req.user.userId,
      isActive: true,
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
    });

    const scheduledContent = await Content.countDocuments({
      userId: req.user.userId,
      isActive: true,
      status: 'scheduled'
    });

    const publishedContent = await Content.countDocuments({
      userId: req.user.userId,
      isActive: true,
      status: 'published'
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          company: user.company,
          industry: user.industry,
          jobTitle: user.jobTitle,
          subscription: user.subscription,
          lastLogin: user.lastLogin
        },
        linkedinProfile: user.linkedinProfile,
        analytics: user.analytics,
        preferences: user.preferences,
        counts: {
          recentContent,
          scheduledContent,
          publishedContent
        }
      }
    });
  } catch (error) {
    logger.error('Get dashboard data error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard data'
    });
  }
});

module.exports = router;

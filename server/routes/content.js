const express = require('express');
const Content = require('../models/Content');
const { aiService } = require('../services/aiService');
const { linkedinService } = require('../services/linkedinService');
const { validateContentCreation } = require('../middleware/validation');
const logger = require('../utils/logger');

const router = express.Router();

// Get all content for a user
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status;
    const contentType = req.query.contentType;
    const sort = req.query.sort || '-createdAt';

    const query = { userId: req.user.userId, isActive: true };
    
    if (status) query.status = status;
    if (contentType) query.contentType = contentType;

    const total = await Content.countDocuments(query);
    const content = await Content.find(query)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('collaborators.userId', 'firstName lastName email')
      .exec();

    res.json({
      success: true,
      data: {
        content,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: limit
        }
      }
    });
  } catch (error) {
    logger.error('Get content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve content'
    });
  }
});

// Get single content by ID
router.get('/:id', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.id,
      userId: req.user.userId,
      isActive: true
    }).populate('collaborators.userId', 'firstName lastName email');

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    res.json({
      success: true,
      data: content
    });
  } catch (error) {
    logger.error('Get content by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve content'
    });
  }
});

// Create new content
router.post('/', validateContentCreation, async (req, res) => {
  try {
    const contentData = {
      ...req.body,
      userId: req.user.userId
    };

    const content = new Content(contentData);
    await content.save();

    logger.info(`Content created: ${content._id} by user: ${req.user.userId}`);

    res.status(201).json({
      success: true,
      message: 'Content created successfully',
      data: content
    });
  } catch (error) {
    logger.error('Create content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create content'
    });
  }
});

// Generate content using AI
router.post('/generate', async (req, res) => {
  try {
    const { 
      prompt, 
      contentType = 'post', 
      tone = 'professional', 
      targetAudience,
      keywords = [],
      aiModel = 'gpt-4'
    } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: 'Prompt is required'
      });
    }

    // Generate content using AI service
    const generatedContent = await aiService.generateContent({
      prompt,
      contentType,
      tone,
      targetAudience,
      keywords,
      model: aiModel
    });

    // Create content record
    const content = new Content({
      userId: req.user.userId,
      title: generatedContent.title,
      content: generatedContent.content,
      contentType,
      generationMethod: 'ai-generated',
      aiModel,
      prompt,
      hashtags: generatedContent.hashtags || [],
      targetAudience,
      contentScore: generatedContent.score || {}
    });

    await content.save();

    logger.info(`AI content generated: ${content._id} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Content generated successfully',
      data: content
    });
  } catch (error) {
    logger.error('AI content generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate content'
    });
  }
});

// Update content
router.put('/:id', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.id,
      userId: req.user.userId,
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    // Store version history
    content.versions.push({
      content: content.content,
      createdAt: new Date(),
      changes: req.body.changes || 'Manual update'
    });

    // Update content
    Object.assign(content, req.body);
    await content.save();

    logger.info(`Content updated: ${content._id} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Content updated successfully',
      data: content
    });
  } catch (error) {
    logger.error('Update content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update content'
    });
  }
});

// Publish content to LinkedIn
router.post('/:id/publish', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.id,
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
        message: 'Content is already published'
      });
    }

    // Publish to LinkedIn
    const publishResult = await linkedinService.publishPost(req.user.userId, content);

    // Update content with LinkedIn post details
    content.status = 'published';
    content.linkedinPost = {
      postId: publishResult.postId,
      postUrl: publishResult.postUrl,
      publishedAt: new Date(),
      visibility: content.linkedinPost?.visibility || 'public'
    };

    await content.save();

    logger.info(`Content published to LinkedIn: ${content._id} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Content published successfully',
      data: {
        content,
        linkedinPost: publishResult
      }
    });
  } catch (error) {
    logger.error('Publish content error:', error);
    
    // Update content status to failed
    if (req.params.id) {
      await Content.findByIdAndUpdate(req.params.id, { status: 'failed' });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to publish content'
    });
  }
});

// Schedule content
router.post('/:id/schedule', async (req, res) => {
  try {
    const { scheduledDate, timezone, isRecurring, recurringPattern } = req.body;

    const content = await Content.findOne({
      _id: req.params.id,
      userId: req.user.userId,
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    // Update scheduling information
    content.status = 'scheduled';
    content.scheduling = {
      scheduledDate: new Date(scheduledDate),
      timezone,
      isRecurring,
      recurringPattern
    };

    await content.save();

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

// Delete content (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.id,
      userId: req.user.userId,
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    content.isActive = false;
    await content.save();

    logger.info(`Content deleted: ${content._id} by user: ${req.user.userId}`);

    res.json({
      success: true,
      message: 'Content deleted successfully'
    });
  } catch (error) {
    logger.error('Delete content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete content'
    });
  }
});

// Get content analytics
router.get('/:id/analytics', async (req, res) => {
  try {
    const content = await Content.findOne({
      _id: req.params.id,
      userId: req.user.userId,
      isActive: true
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    // If content is published, get latest analytics
    if (content.status === 'published' && content.linkedinPost?.postId) {
      try {
        const analytics = await linkedinService.getPostAnalytics(
          req.user.userId,
          content.linkedinPost.postId
        );
        
        // Update content analytics
        content.analytics = { ...content.analytics, ...analytics };
        content.analytics.lastUpdated = new Date();
        await content.save();
      } catch (analyticsError) {
        logger.warn('Failed to fetch fresh analytics:', analyticsError);
      }
    }

    res.json({
      success: true,
      data: {
        analytics: content.analytics,
        contentScore: content.contentScore,
        publishedAt: content.linkedinPost?.publishedAt
      }
    });
  } catch (error) {
    logger.error('Get content analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics'
    });
  }
});

module.exports = router;

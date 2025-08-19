const Joi = require('joi');
const logger = require('../utils/logger');

// User registration validation
const validateRegistration = (req, res, next) => {
  const schema = Joi.object({
    email: Joi.string().email().required().messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email is required'
    }),
    password: Joi.string().min(6).required().messages({
      'string.min': 'Password must be at least 6 characters long',
      'any.required': 'Password is required'
    }),
    firstName: Joi.string().min(2).max(50).required().messages({
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters',
      'any.required': 'First name is required'
    }),
    lastName: Joi.string().min(2).max(50).required().messages({
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters',
      'any.required': 'Last name is required'
    }),
    company: Joi.string().max(100).optional().allow(''),
    industry: Joi.string().max(100).optional().allow(''),
    jobTitle: Joi.string().max(100).optional().allow('')
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

// User login validation
const validateLogin = (req, res, next) => {
  const schema = Joi.object({
    email: Joi.string().email().required().messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email is required'
    }),
    password: Joi.string().required().messages({
      'any.required': 'Password is required'
    })
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

// Content creation validation
const validateContentCreation = (req, res, next) => {
  const schema = Joi.object({
    title: Joi.string().min(1).max(200).required().messages({
      'string.min': 'Title cannot be empty',
      'string.max': 'Title cannot exceed 200 characters',
      'any.required': 'Title is required'
    }),
    content: Joi.string().min(1).max(3000).required().messages({
      'string.min': 'Content cannot be empty',
      'string.max': 'Content cannot exceed 3000 characters',
      'any.required': 'Content is required'
    }),
    contentType: Joi.string().valid('article', 'post', 'video', 'image', 'poll').required().messages({
      'any.only': 'Content type must be one of: article, post, video, image, poll',
      'any.required': 'Content type is required'
    }),
    hashtags: Joi.array().items(Joi.string().max(50)).max(10).optional().messages({
      'array.max': 'Maximum 10 hashtags allowed',
      'string.max': 'Each hashtag cannot exceed 50 characters'
    }),
    mentions: Joi.array().items(Joi.string().max(100)).max(5).optional().messages({
      'array.max': 'Maximum 5 mentions allowed',
      'string.max': 'Each mention cannot exceed 100 characters'
    }),
    targetAudience: Joi.object({
      industries: Joi.array().items(Joi.string()).optional(),
      jobTitles: Joi.array().items(Joi.string()).optional(),
      companySizes: Joi.array().items(Joi.string()).optional(),
      locations: Joi.array().items(Joi.string()).optional()
    }).optional(),
    generationMethod: Joi.string().valid('manual', 'ai-generated', 'ai-assisted').optional(),
    aiModel: Joi.string().valid('gpt-4', 'gpt-3.5-turbo', 'claude-3').optional(),
    prompt: Joi.string().max(500).optional().messages({
      'string.max': 'Prompt cannot exceed 500 characters'
    })
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

// User profile update validation
const validateProfileUpdate = (req, res, next) => {
  const schema = Joi.object({
    firstName: Joi.string().min(2).max(50).optional().messages({
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters'
    }),
    lastName: Joi.string().min(2).max(50).optional().messages({
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters'
    }),
    company: Joi.string().max(100).optional().allow(''),
    industry: Joi.string().max(100).optional().allow(''),
    jobTitle: Joi.string().max(100).optional().allow(''),
    preferences: Joi.object({
      contentTypes: Joi.array().items(
        Joi.string().valid('article', 'post', 'video', 'image', 'poll')
      ).optional(),
      postingFrequency: Joi.string().valid('daily', 'weekly', 'bi-weekly', 'monthly').optional(),
      bestPostingTimes: Joi.array().items(
        Joi.object({
          day: Joi.string().valid('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday').required(),
          time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).required().messages({
            'string.pattern.base': 'Time must be in HH:MM format'
          })
        })
      ).optional(),
      targetAudience: Joi.object({
        industries: Joi.array().items(Joi.string()).optional(),
        jobTitles: Joi.array().items(Joi.string()).optional(),
        companySizes: Joi.array().items(Joi.string()).optional(),
        locations: Joi.array().items(Joi.string()).optional()
      }).optional(),
      contentTone: Joi.string().valid('professional', 'casual', 'thought-leadership', 'educational', 'promotional').optional(),
      aiModel: Joi.string().valid('gpt-4', 'gpt-3.5-turbo', 'claude-3').optional()
    }).optional()
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

// Content scheduling validation
const validateScheduling = (req, res, next) => {
  const schema = Joi.object({
    scheduledDate: Joi.date().min('now').required().messages({
      'date.min': 'Scheduled date must be in the future',
      'any.required': 'Scheduled date is required'
    }),
    timezone: Joi.string().required().messages({
      'any.required': 'Timezone is required'
    }),
    isRecurring: Joi.boolean().optional(),
    recurringPattern: Joi.when('isRecurring', {
      is: true,
      then: Joi.object({
        frequency: Joi.string().valid('daily', 'weekly', 'monthly').required(),
        interval: Joi.number().integer().min(1).max(365).required().messages({
          'number.min': 'Interval must be at least 1',
          'number.max': 'Interval cannot exceed 365'
        }),
        daysOfWeek: Joi.array().items(Joi.number().integer().min(0).max(6)).when('frequency', {
          is: 'weekly',
          then: Joi.required()
        }),
        endDate: Joi.date().min(Joi.ref('scheduledDate')).optional().messages({
          'date.min': 'End date must be after scheduled date'
        })
      }).required(),
      otherwise: Joi.optional()
    })
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

// AI content generation validation
const validateAIGeneration = (req, res, next) => {
  const schema = Joi.object({
    prompt: Joi.string().min(10).max(500).required().messages({
      'string.min': 'Prompt must be at least 10 characters long',
      'string.max': 'Prompt cannot exceed 500 characters',
      'any.required': 'Prompt is required'
    }),
    contentType: Joi.string().valid('article', 'post', 'video', 'image', 'poll').optional(),
    tone: Joi.string().valid('professional', 'casual', 'thought-leadership', 'educational', 'promotional').optional(),
    keywords: Joi.array().items(Joi.string().max(50)).max(10).optional().messages({
      'array.max': 'Maximum 10 keywords allowed',
      'string.max': 'Each keyword cannot exceed 50 characters'
    }),
    targetAudience: Joi.object({
      industries: Joi.array().items(Joi.string()).optional(),
      jobTitles: Joi.array().items(Joi.string()).optional(),
      companySizes: Joi.array().items(Joi.string()).optional(),
      locations: Joi.array().items(Joi.string()).optional()
    }).optional(),
    aiModel: Joi.string().valid('gpt-4', 'gpt-3.5-turbo', 'claude-3').optional()
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

// Password change validation
const validatePasswordChange = (req, res, next) => {
  const schema = Joi.object({
    currentPassword: Joi.string().required().messages({
      'any.required': 'Current password is required'
    }),
    newPassword: Joi.string().min(6).required().messages({
      'string.min': 'New password must be at least 6 characters long',
      'any.required': 'New password is required'
    }),
    confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required().messages({
      'any.only': 'Passwords do not match',
      'any.required': 'Password confirmation is required'
    })
  });

  const { error } = schema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }

  next();
};

module.exports = {
  validateRegistration,
  validateLogin,
  validateContentCreation,
  validateProfileUpdate,
  validateScheduling,
  validateAIGeneration,
  validatePasswordChange
};

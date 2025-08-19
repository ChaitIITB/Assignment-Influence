const OpenAI = require('openai');
const { Anthropic } = require('@anthropic-ai/sdk');
const logger = require('../utils/logger');

class AIService {
  constructor() {
    // Initialize OpenAI
    if (process.env.OPENAI_API_KEY) {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }

    // Initialize Anthropic
    if (process.env.ANTHROPIC_API_KEY) {
      this.anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
      });
    }
  }

  /**
   * Generate content using AI
   */
  async generateContent(options) {
    const {
      prompt,
      contentType = 'post',
      tone = 'professional',
      targetAudience = {},
      keywords = [],
      model = 'gpt-4',
      maxLength = 3000
    } = options;

    try {
      let generatedContent;

      if (model.startsWith('gpt')) {
        generatedContent = await this.generateWithOpenAI({
          prompt,
          contentType,
          tone,
          targetAudience,
          keywords,
          model,
          maxLength
        });
      } else if (model.startsWith('claude')) {
        generatedContent = await this.generateWithClaude({
          prompt,
          contentType,
          tone,
          targetAudience,
          keywords,
          model,
          maxLength
        });
      } else {
        throw new Error(`Unsupported AI model: ${model}`);
      }

      // Analyze and score the generated content
      const contentScore = await this.analyzeContent(generatedContent.content);

      return {
        ...generatedContent,
        score: contentScore
      };
    } catch (error) {
      logger.error('AI content generation error:', error);
      throw new Error('Failed to generate content with AI');
    }
  }

  /**
   * Generate content using OpenAI
   */
  async generateWithOpenAI(options) {
    const {
      prompt,
      contentType,
      tone,
      targetAudience,
      keywords,
      model,
      maxLength
    } = options;

    const systemPrompt = this.buildSystemPrompt(contentType, tone, targetAudience, keywords);
    const userPrompt = this.buildUserPrompt(prompt, contentType, maxLength);

    try {
      const response = await this.openai.chat.completions.create({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: Math.min(4000, Math.ceil(maxLength * 1.2)),
        temperature: 0.7,
        presence_penalty: 0.1,
        frequency_penalty: 0.1
      });

      const content = response.choices[0].message.content;
      return this.parseGeneratedContent(content, contentType);
    } catch (error) {
      logger.error('OpenAI API error:', error);
      throw error;
    }
  }

  /**
   * Generate content using Anthropic Claude
   */
  async generateWithClaude(options) {
    const {
      prompt,
      contentType,
      tone,
      targetAudience,
      keywords,
      model,
      maxLength
    } = options;

    const systemPrompt = this.buildSystemPrompt(contentType, tone, targetAudience, keywords);
    const userPrompt = this.buildUserPrompt(prompt, contentType, maxLength);

    try {
      const response = await this.anthropic.messages.create({
        model: 'claude-3-sonnet-20240229',
        max_tokens: Math.min(4000, Math.ceil(maxLength * 1.2)),
        messages: [
          {
            role: 'user',
            content: `${systemPrompt}\n\n${userPrompt}`
          }
        ],
        temperature: 0.7
      });

      const content = response.content[0].text;
      return this.parseGeneratedContent(content, contentType);
    } catch (error) {
      logger.error('Anthropic API error:', error);
      throw error;
    }
  }

  /**
   * Build system prompt for AI models
   */
  buildSystemPrompt(contentType, tone, targetAudience, keywords) {
    let prompt = `You are a professional LinkedIn content creator and social media strategist. `;
    
    prompt += `Create engaging ${contentType} content with a ${tone} tone. `;
    
    if (targetAudience.industries?.length) {
      prompt += `Target audience works in: ${targetAudience.industries.join(', ')}. `;
    }
    
    if (targetAudience.jobTitles?.length) {
      prompt += `Target job titles: ${targetAudience.jobTitles.join(', ')}. `;
    }
    
    if (keywords.length) {
      prompt += `Include these keywords naturally: ${keywords.join(', ')}. `;
    }

    prompt += `Follow LinkedIn best practices:
    - Start with a hook to grab attention
    - Use short paragraphs for readability
    - Include relevant emojis sparingly
    - End with a call-to-action
    - Suggest 3-5 relevant hashtags
    - Keep professional but engaging
    - Optimize for LinkedIn's algorithm
    
    Return the response in this JSON format:
    {
      "title": "Engaging title/headline",
      "content": "Full post content",
      "hashtags": ["hashtag1", "hashtag2", "hashtag3"],
      "callToAction": "Specific call to action",
      "keyPoints": ["point1", "point2", "point3"]
    }`;

    return prompt;
  }

  /**
   * Build user prompt
   */
  buildUserPrompt(prompt, contentType, maxLength) {
    return `Create a LinkedIn ${contentType} about: ${prompt}
    
    Keep the content under ${maxLength} characters and make it highly engaging and shareable.
    Focus on providing value to the audience while maintaining authenticity.`;
  }

  /**
   * Parse generated content from AI response
   */
  parseGeneratedContent(content, contentType) {
    try {
      // Try to parse as JSON first
      const parsed = JSON.parse(content);
      return {
        title: parsed.title || '',
        content: parsed.content || content,
        hashtags: parsed.hashtags || [],
        callToAction: parsed.callToAction || '',
        keyPoints: parsed.keyPoints || []
      };
    } catch (error) {
      // If not JSON, extract content manually
      const lines = content.split('\n').filter(line => line.trim());
      
      const title = lines[0] || `${contentType.charAt(0).toUpperCase() + contentType.slice(1)} Content`;
      const mainContent = lines.slice(1).join('\n').trim();
      
      // Extract hashtags
      const hashtagRegex = /#\w+/g;
      const hashtags = (mainContent.match(hashtagRegex) || []).map(tag => tag.slice(1));
      
      return {
        title,
        content: mainContent,
        hashtags: hashtags.slice(0, 5), // Limit to 5 hashtags
        callToAction: '',
        keyPoints: []
      };
    }
  }

  /**
   * Analyze content quality and provide scoring
   */
  async analyzeContent(content) {
    try {
      const analysisPrompt = `Analyze this LinkedIn content and provide scores (0-100) for:
      1. Quality and professionalism
      2. Engagement potential
      3. Viral potential
      4. SEO optimization
      5. Overall sentiment (-1 to 1)
      
      Content: "${content}"
      
      Return response as JSON:
      {
        "qualityScore": number,
        "engagementPrediction": number,
        "viralPotential": number,
        "seoScore": number,
        "sentimentScore": number,
        "suggestions": ["suggestion1", "suggestion2"]
      }`;

      if (this.openai) {
        const response = await this.openai.chat.completions.create({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: analysisPrompt }],
          max_tokens: 500,
          temperature: 0.3
        });

        try {
          return JSON.parse(response.choices[0].message.content);
        } catch (parseError) {
          logger.warn('Failed to parse content analysis:', parseError);
        }
      }

      // Fallback basic analysis
      return {
        qualityScore: this.calculateQualityScore(content),
        engagementPrediction: this.calculateEngagementScore(content),
        viralPotential: this.calculateViralScore(content),
        seoScore: this.calculateSEOScore(content),
        sentimentScore: 0.5,
        suggestions: []
      };
    } catch (error) {
      logger.error('Content analysis error:', error);
      return {
        qualityScore: 70,
        engagementPrediction: 60,
        viralPotential: 50,
        seoScore: 65,
        sentimentScore: 0.5,
        suggestions: []
      };
    }
  }

  /**
   * Calculate basic quality score
   */
  calculateQualityScore(content) {
    let score = 50;
    
    // Length check
    if (content.length > 100 && content.length < 2000) score += 20;
    
    // Paragraph structure
    if (content.includes('\n\n')) score += 10;
    
    // Professional language indicators
    const professionalWords = ['expertise', 'experience', 'insights', 'strategy', 'innovation'];
    const professionalCount = professionalWords.filter(word => 
      content.toLowerCase().includes(word)
    ).length;
    score += Math.min(professionalCount * 5, 20);
    
    return Math.min(score, 100);
  }

  /**
   * Calculate engagement score
   */
  calculateEngagementScore(content) {
    let score = 40;
    
    // Question marks (encourage engagement)
    const questionCount = (content.match(/\?/g) || []).length;
    score += Math.min(questionCount * 10, 30);
    
    // Call to action indicators
    const ctaWords = ['comment', 'share', 'thoughts', 'experience', 'agree', 'think'];
    const ctaCount = ctaWords.filter(word => 
      content.toLowerCase().includes(word)
    ).length;
    score += Math.min(ctaCount * 5, 20);
    
    // Emojis (moderate use)
    const emojiCount = (content.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu) || []).length;
    if (emojiCount > 0 && emojiCount < 10) score += 10;
    
    return Math.min(score, 100);
  }

  /**
   * Calculate viral potential score
   */
  calculateViralScore(content) {
    let score = 30;
    
    // Trending topics or controversial elements
    const viralWords = ['breakthrough', 'secret', 'surprising', 'shocking', 'amazing', 'incredible'];
    const viralCount = viralWords.filter(word => 
      content.toLowerCase().includes(word)
    ).length;
    score += Math.min(viralCount * 15, 45);
    
    // Storytelling elements
    if (content.includes('story') || content.includes('experience')) score += 15;
    
    // Data or statistics
    if (/\d+%|\d+x|statistics|data|research/.test(content)) score += 10;
    
    return Math.min(score, 100);
  }

  /**
   * Calculate SEO score
   */
  calculateSEOScore(content) {
    let score = 40;
    
    // Keyword density (basic check)
    const words = content.toLowerCase().split(/\s+/);
    const uniqueWords = new Set(words);
    const keywordDensity = words.length > 0 ? uniqueWords.size / words.length : 0;
    
    if (keywordDensity > 0.3 && keywordDensity < 0.8) score += 20;
    
    // Hashtags
    const hashtagCount = (content.match(/#\w+/g) || []).length;
    if (hashtagCount >= 3 && hashtagCount <= 5) score += 20;
    
    // Readability (sentence length)
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const avgSentenceLength = sentences.reduce((sum, s) => sum + s.split(/\s+/).length, 0) / sentences.length;
    if (avgSentenceLength > 10 && avgSentenceLength < 25) score += 20;
    
    return Math.min(score, 100);
  }

  /**
   * Generate content variations
   */
  async generateVariations(originalContent, count = 3) {
    try {
      const prompt = `Create ${count} variations of this LinkedIn content. 
      Keep the core message but change the tone, structure, or approach:
      
      Original: "${originalContent}"
      
      Return as JSON array: [{"title": "Title", "content": "Content", "variation": "short_description"}]`;

      if (this.openai) {
        const response = await this.openai.chat.completions.create({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 2000,
          temperature: 0.8
        });

        try {
          return JSON.parse(response.choices[0].message.content);
        } catch (parseError) {
          logger.warn('Failed to parse variations:', parseError);
        }
      }

      return [];
    } catch (error) {
      logger.error('Generate variations error:', error);
      return [];
    }
  }

  /**
   * Optimize content for LinkedIn algorithm
   */
  async optimizeForLinkedIn(content) {
    try {
      const prompt = `Optimize this content for LinkedIn's algorithm and engagement:
      
      Original: "${content}"
      
      Improvements:
      1. Add compelling hook in first line
      2. Optimize for mobile reading (short paragraphs)
      3. Include call-to-action
      4. Suggest relevant hashtags
      5. Ensure professional tone
      
      Return optimized version with explanation of changes.`;

      if (this.openai) {
        const response = await this.openai.chat.completions.create({
          model: 'gpt-4',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 1500,
          temperature: 0.5
        });

        return response.choices[0].message.content;
      }

      return content;
    } catch (error) {
      logger.error('Content optimization error:', error);
      return content;
    }
  }
}

module.exports = {
  aiService: new AIService()
};

import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  Card,
  CardContent,
  Chip,
  Avatar,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Slider,
  Switch,
  FormControlLabel,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  AutoAwesome,
  Schedule,
  Publish,
  Preview,
  Refresh,
  Settings,
  TrendingUp,
  Psychology,
  Lightbulb,
  Target
} from '@mui/icons-material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contentApi, linkedinApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

function TabPanel({ children, value, index, ...other }) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`content-tabpanel-${index}`}
      aria-labelledby={`content-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
}

const ContentCreation = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(0);
  const [content, setContent] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt-3.5-turbo');
  const [tone, setTone] = useState('professional');
  const [length, setLength] = useState(200);
  const [includeHashtags, setIncludeHashtags] = useState(true);
  const [includeEmojis, setIncludeEmojis] = useState(false);
  const [scheduledFor, setScheduledFor] = useState(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [generatedSuggestions, setGeneratedSuggestions] = useState([]);

  // Get AI suggestions for content topics
  const { data: contentSuggestions } = useQuery({
    queryKey: ['content', 'suggestions', user?.industry],
    queryFn: () => contentApi.getContentSuggestions(user?.industry),
    enabled: !!user?.industry
  });

  // Get optimal posting times
  const { data: optimalTimes } = useQuery({
    queryKey: ['analytics', 'optimal-times'],
    queryFn: () => contentApi.getOptimalPostingTimes()
  });

  // Generate content mutation
  const generateContentMutation = useMutation({
    mutationFn: (data) => contentApi.generateContent(data),
    onSuccess: (data) => {
      setGeneratedSuggestions(data.suggestions || []);
      if (data.content) {
        setContent(data.content);
      }
    }
  });

  // Publish content mutation
  const publishContentMutation = useMutation({
    mutationFn: (data) => contentApi.publishContent(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['content']);
      // Reset form or redirect
      setContent('');
      setAiPrompt('');
    }
  });

  // Schedule content mutation
  const scheduleContentMutation = useMutation({
    mutationFn: (data) => contentApi.scheduleContent(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['content']);
      setContent('');
      setAiPrompt('');
      setScheduledFor(null);
      setIsScheduling(false);
    }
  });

  const handleTabChange = (event, newValue) => {
    setTab(newValue);
  };

  const handleGenerateContent = () => {
    if (!aiPrompt.trim()) return;

    generateContentMutation.mutate({
      prompt: aiPrompt,
      model: selectedModel,
      tone,
      length,
      includeHashtags,
      includeEmojis,
      industry: user?.industry
    });
  };

  const handleUseSuggestion = (suggestion) => {
    setContent(suggestion);
  };

  const handlePublish = () => {
    if (!content.trim()) return;

    publishContentMutation.mutate({
      text: content,
      publishNow: true
    });
  };

  const handleSchedule = () => {
    if (!content.trim() || !scheduledFor) return;

    scheduleContentMutation.mutate({
      text: content,
      scheduledFor: scheduledFor.toISOString()
    });
  };

  const handlePreview = () => {
    setPreviewOpen(true);
  };

  const handleUseOptimalTime = (time) => {
    const now = new Date();
    const [hours, minutes] = time.split(':');
    const scheduledDate = new Date(now);
    scheduledDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    
    // If the time has passed today, schedule for tomorrow
    if (scheduledDate <= now) {
      scheduledDate.setDate(scheduledDate.getDate() + 1);
    }
    
    setScheduledFor(scheduledDate);
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ p: 3 }}>
        {/* Header */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" gutterBottom>
            Create Content
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Use AI to generate engaging LinkedIn content or write your own
          </Typography>
        </Box>

        {/* LinkedIn Connection Check */}
        {!user?.linkedinConnected && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            Connect your LinkedIn account to publish content directly
          </Alert>
        )}

        <Grid container spacing={3}>
          {/* Main Content Area */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3 }}>
              <Tabs value={tab} onChange={handleTabChange} sx={{ mb: 3 }}>
                <Tab 
                  label="AI Generate" 
                  icon={<AutoAwesome />} 
                  iconPosition="start"
                />
                <Tab 
                  label="Write Manually" 
                  icon={<Psychology />} 
                  iconPosition="start"
                />
              </Tabs>

              <TabPanel value={tab} index={0}>
                {/* AI Generation Tab */}
                <Box sx={{ mb: 3 }}>
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    label="Describe what you want to post about"
                    placeholder="e.g., Share insights about remote work productivity, Announce a new product launch, Discuss industry trends..."
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    sx={{ mb: 2 }}
                  />

                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>AI Model</InputLabel>
                        <Select
                          value={selectedModel}
                          onChange={(e) => setSelectedModel(e.target.value)}
                          label="AI Model"
                        >
                          <MenuItem value="gpt-3.5-turbo">GPT-3.5 Turbo (Fast)</MenuItem>
                          <MenuItem value="gpt-4">GPT-4 (High Quality)</MenuItem>
                          <MenuItem value="claude-3-haiku">Claude 3 Haiku</MenuItem>
                          <MenuItem value="claude-3-sonnet">Claude 3 Sonnet</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth>
                        <InputLabel>Tone</InputLabel>
                        <Select
                          value={tone}
                          onChange={(e) => setTone(e.target.value)}
                          label="Tone"
                        >
                          <MenuItem value="professional">Professional</MenuItem>
                          <MenuItem value="casual">Casual</MenuItem>
                          <MenuItem value="inspirational">Inspirational</MenuItem>
                          <MenuItem value="humorous">Humorous</MenuItem>
                          <MenuItem value="educational">Educational</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                  </Grid>

                  <Box sx={{ mb: 2 }}>
                    <Typography gutterBottom>Content Length: {length} characters</Typography>
                    <Slider
                      value={length}
                      onChange={(e, newValue) => setLength(newValue)}
                      min={50}
                      max={3000}
                      step={50}
                      marks={[
                        { value: 50, label: 'Short' },
                        { value: 1500, label: 'Medium' },
                        { value: 3000, label: 'Long' }
                      ]}
                    />
                  </Box>

                  <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={includeHashtags}
                          onChange={(e) => setIncludeHashtags(e.target.checked)}
                        />
                      }
                      label="Include Hashtags"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={includeEmojis}
                          onChange={(e) => setIncludeEmojis(e.target.checked)}
                        />
                      }
                      label="Include Emojis"
                    />
                  </Box>

                  <Button
                    variant="contained"
                    onClick={handleGenerateContent}
                    disabled={!aiPrompt.trim() || generateContentMutation.isPending}
                    startIcon={generateContentMutation.isPending ? <CircularProgress size={20} /> : <AutoAwesome />}
                    sx={{ mb: 3 }}
                  >
                    {generateContentMutation.isPending ? 'Generating...' : 'Generate Content'}
                  </Button>

                  {/* Generated Suggestions */}
                  {generatedSuggestions.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        AI Suggestions
                      </Typography>
                      {generatedSuggestions.map((suggestion, index) => (
                        <Card key={index} sx={{ mb: 2 }}>
                          <CardContent>
                            <Typography variant="body2" sx={{ mb: 2 }}>
                              {suggestion}
                            </Typography>
                            <Button
                              size="small"
                              onClick={() => handleUseSuggestion(suggestion)}
                            >
                              Use This
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </Box>
                  )}
                </Box>
              </TabPanel>

              <TabPanel value={tab} index={1}>
                {/* Manual Writing Tab */}
                <Typography variant="h6" gutterBottom>
                  Write Your Post
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Create your LinkedIn post from scratch
                </Typography>
              </TabPanel>

              {/* Content Editor */}
              <TextField
                fullWidth
                multiline
                rows={8}
                label="Your LinkedIn Post"
                placeholder="Write your content here..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                sx={{ mb: 2 }}
              />

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  {content.length} characters
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    variant="outlined"
                    onClick={handlePreview}
                    startIcon={<Preview />}
                    disabled={!content.trim()}
                  >
                    Preview
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => setIsScheduling(!isScheduling)}
                    startIcon={<Schedule />}
                  >
                    Schedule
                  </Button>
                  <Button
                    variant="contained"
                    onClick={handlePublish}
                    disabled={!content.trim() || publishContentMutation.isPending || !user?.linkedinConnected}
                    startIcon={publishContentMutation.isPending ? <CircularProgress size={20} /> : <Publish />}
                  >
                    {publishContentMutation.isPending ? 'Publishing...' : 'Publish Now'}
                  </Button>
                </Box>
              </Box>

              {/* Scheduling Options */}
              {isScheduling && (
                <Box sx={{ mt: 3, p: 2, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                  <Typography variant="h6" gutterBottom>
                    Schedule Post
                  </Typography>
                  
                  <DateTimePicker
                    label="Schedule for"
                    value={scheduledFor}
                    onChange={setScheduledFor}
                    renderInput={(params) => <TextField {...params} fullWidth sx={{ mb: 2 }} />}
                    minDateTime={new Date()}
                  />

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      Choose a time or use AI recommendations
                    </Typography>
                    <Button
                      variant="contained"
                      onClick={handleSchedule}
                      disabled={!scheduledFor || !content.trim() || scheduleContentMutation.isPending}
                      startIcon={scheduleContentMutation.isPending ? <CircularProgress size={20} /> : <Schedule />}
                    >
                      {scheduleContentMutation.isPending ? 'Scheduling...' : 'Schedule Post'}
                    </Button>
                  </Box>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Sidebar */}
          <Grid item xs={12} md={4}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              
              {/* Content Suggestions */}
              {contentSuggestions && contentSuggestions.length > 0 && (
                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    <Lightbulb sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Content Ideas
                  </Typography>
                  {contentSuggestions.slice(0, 3).map((suggestion, index) => (
                    <Card key={index} sx={{ mb: 2 }}>
                      <CardContent sx={{ py: 2 }}>
                        <Typography variant="body2" sx={{ mb: 1 }}>
                          {suggestion.title}
                        </Typography>
                        <Chip size="small" label={suggestion.category} />
                      </CardContent>
                    </Card>
                  ))}
                </Paper>
              )}

              {/* Optimal Posting Times */}
              {optimalTimes && (
                <Paper sx={{ p: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    <TrendingUp sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Best Times to Post
                  </Typography>
                  {optimalTimes.slice(0, 3).map((time, index) => (
                    <Box key={index} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="body2">
                        {time.day} at {time.time}
                      </Typography>
                      <Button
                        size="small"
                        onClick={() => handleUseOptimalTime(time.time)}
                        disabled={!isScheduling}
                      >
                        Use
                      </Button>
                    </Box>
                  ))}
                </Paper>
              )}

              {/* Performance Tips */}
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  <Target sx={{ mr: 1, verticalAlign: 'middle' }} />
                  Performance Tips
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Typography variant="body2">
                    • Posts with questions get 50% more engagement
                  </Typography>
                  <Typography variant="body2">
                    • Include 3-5 relevant hashtags for better reach
                  </Typography>
                  <Typography variant="body2">
                    • Post during business hours for B2B content
                  </Typography>
                  <Typography variant="body2">
                    • Use personal stories to increase relatability
                  </Typography>
                </Box>
              </Paper>
            </Box>
          </Grid>
        </Grid>

        {/* Preview Dialog */}
        <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>Post Preview</DialogTitle>
          <DialogContent>
            <Paper sx={{ p: 2, bgcolor: '#f8f9fa' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Avatar sx={{ mr: 2 }}>{user?.firstName?.[0]}</Avatar>
                <Box>
                  <Typography variant="subtitle2">
                    {user?.firstName} {user?.lastName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {user?.company} • Now
                  </Typography>
                </Box>
              </Box>
              <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                {content}
              </Typography>
            </Paper>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPreviewOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default ContentCreation;

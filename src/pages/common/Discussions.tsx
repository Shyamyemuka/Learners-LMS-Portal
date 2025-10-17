import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GraduationCap, ArrowLeft, MessageSquare, Send, Search, User as UserIcon, LogOut, User, Edit, Trash2, Reply } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Database } from '@/integrations/supabase/types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useProfile } from '@/hooks/useProfile';
import { getInitials } from '@/lib/string';

type DiscussionWithAuthor = Database['public']['Tables']['discussions']['Row'] & {
  author_name: string;
  author_role: string;
  reply_count: number;
};

type ReplyWithAuthor = Database['public']['Tables']['discussion_replies']['Row'] & {
  author_name: string;
  author_role: string;
};

const Discussions: React.FC = () => {
  const [course, setCourse] = useState<Database['public']['Tables']['courses']['Row'] | null>(null);
  const [discussions, setDiscussions] = useState<DiscussionWithAuthor[]>([]);
  const [selectedDiscussion, setSelectedDiscussion] = useState<DiscussionWithAuthor | null>(null);
  const [replies, setReplies] = useState<ReplyWithAuthor[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'my-posts'>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newDiscussion, setNewDiscussion] = useState({ title: '', content: '' });
  const [replyContent, setReplyContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id: courseId } = useParams<{ id: string }>();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile } = useProfile();
  const channelRef = useRef<any>(null);
  const replyChannelRef = useRef<any>(null);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast({
        title: "Logged out successfully",
        description: "You have been logged out of your account.",
      });
      navigate("/");
    } catch (error: any) {
      toast({
        title: "Error logging out",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const fetchCourseAndDiscussions = async () => {
    if (!courseId) {
      toast({
        title: "Error",
        description: "Course ID is required",
        variant: "destructive",
      });
      navigate(-1);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Authentication required",
          description: "Please log in to continue",
          variant: "destructive",
        });
        navigate('/auth/login');
        return;
      }

      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .select('*')
        .eq('id', courseId)
        .single();

      if (courseError || !courseData) {
        toast({
          title: "Course not found",
          description: "The requested course could not be found",
          variant: "destructive",
        });
        navigate(-1);
        return;
      }

      setCourse(courseData);

      const isTeacher = courseData.teacher_id === user.id;
      const { data: enrollmentData } = await supabase
        .from('enrollments')
        .select('id')
        .eq('course_id', courseId)
        .eq('student_id', user.id)
        .maybeSingle();

      const isEnrolled = !!enrollmentData;

      if (!isTeacher && !isEnrolled) {
        toast({
          title: "Unauthorized",
          description: "You don't have access to this course",
          variant: "destructive",
        });
        navigate(isTeacher ? `/teacher/courses/${courseId}` : `/student/courses/${courseId}`);
        return;
      }

      const { data: discussionsData, error: discussionsError } = await supabase
        .from('discussions')
        .select('*')
        .eq('course_id', courseId)
        .order('created_at', { ascending: false });

      if (discussionsError) throw discussionsError;

      if (discussionsData.length === 0) {
        setDiscussions([]);
        return;
      }

      const userIds = [...new Set(discussionsData.map(d => d.user_id))];
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('id', userIds);

      if (profilesError) throw profilesError;

      const profileMap = new Map(profilesData.map(p => [p.id, { full_name: p.full_name, role: p.role }]));

      const discussionIds = discussionsData.map(d => d.id);
      const { data: allReplies, error: repliesCountError } = await supabase
        .from('discussion_replies')
        .select('discussion_id')
        .in('discussion_id', discussionIds);

      if (repliesCountError) throw repliesCountError;

      const countMap = allReplies.reduce((map, row) => {
        map[row.discussion_id] = (map[row.discussion_id] || 0) + 1;
        return map;
      }, {} as Record<string, number>);

      const discussionsWithAuthors: DiscussionWithAuthor[] = discussionsData.map((discussion) => {
        const profile = profileMap.get(discussion.user_id);
        return {
          ...discussion,
          author_name: profile?.full_name || 'Unknown',
          author_role: profile?.role || 'Unknown',
          reply_count: countMap[discussion.id] || 0,
        };
      });

      setDiscussions(discussionsWithAuthors);
    } catch (error: any) {
      setError(error.message);
      toast({
        title: "Error loading discussions",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeSubscription = () => {
    if (!courseId) return;

    const channel = supabase.channel('discussions-' + courseId);

    channel
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'discussions',
        filter: `course_id=eq.${courseId}`
      }, handleNewDiscussion)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'discussions'
      }, handleDiscussionUpdate)
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'discussions'
      }, handleDiscussionDelete)
      .subscribe();

    channelRef.current = channel;
  };

  const handleNewDiscussion = async (payload: any) => {
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', payload.new.user_id)
        .single();

      if (profileError) throw profileError;

      const newDiscussion: DiscussionWithAuthor = {
        ...payload.new,
        author_name: profileData.full_name,
        author_role: profileData.role,
        reply_count: 0,
      };

      setDiscussions(prev => [newDiscussion, ...prev]);

      if (payload.new.user_id !== profile?.id) {
        toast({
          title: "New discussion posted",
          description: `${profileData.full_name} started a new discussion`,
        });
      }
    } catch (error: any) {
      console.error('Error handling new discussion:', error);
    }
  };

  const handleNewReply = async (payload: any) => {
    try {
      setDiscussions(prev => prev.map(d => d.id === payload.new.discussion_id ? { ...d, reply_count: d.reply_count + 1 } : d ));
      if (selectedDiscussion && selectedDiscussion.id === payload.new.discussion_id) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('full_name, role')
          .eq('id', payload.new.user_id)
          .single();

        if (profileError) throw profileError;

        const newReply: ReplyWithAuthor = {
          ...payload.new,
          author_name: profileData.full_name,
          author_role: profileData.role,
        };

        setReplies(prev => [...prev, newReply]);
        setSelectedDiscussion(prev => prev ? { ...prev, reply_count: prev.reply_count + 1 } : null);

        if (payload.new.user_id !== profile?.id) {
          toast({
            title: "New reply posted",
            description: `${profileData.full_name} replied to the discussion`,
          });
        }
      }
    } catch (error: any) {
      console.error('Error handling new reply:', error);
    }
  };

  const handleDiscussionUpdate = (payload: any) => {
    setDiscussions(prev =>
      prev.map(d => d.id === payload.new.id ? { ...d, ...payload.new } : d)
    );
  };

  const handleDiscussionDelete = (payload: any) => {
    setDiscussions(prev => prev.filter(d => d.id !== payload.old.id));
    if (selectedDiscussion?.id === payload.old.id) {
      setSelectedDiscussion(null);
      setReplies([]);
    }
  };

  const handleReplyDelete = (payload: any) => {
    setReplies(prev => prev.filter(r => r.id !== payload.old.id));
    setDiscussions(prev => prev.map(d => d.id === payload.old.discussion_id ? { ...d, reply_count: d.reply_count - 1 } : d ));
    if (selectedDiscussion && selectedDiscussion.id === payload.old.discussion_id) {
      setSelectedDiscussion(prev => prev ? { ...prev, reply_count: prev.reply_count - 1 } : null);
    }
  };

  useEffect(() => {
    fetchCourseAndDiscussions();
  }, [courseId, navigate, toast]);

  useEffect(() => {
    if (!loading && !channelRef.current) {
      setupRealtimeSubscription();
    }

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [courseId, loading]);

  const handleCreateDiscussion = async () => {
    if (!newDiscussion.title.trim() || !newDiscussion.content.trim()) {
      toast({
        title: "Validation error",
        description: "Please fill in both title and content",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('discussions')
        .insert({
          course_id: courseId,
          user_id: user.id,
          title: newDiscussion.title.trim(),
          content: newDiscussion.content.trim(),
        });

      if (error) throw error;

      toast({
        title: "Discussion created successfully",
        description: "Your discussion has been posted",
      });

      setNewDiscussion({ title: '', content: '' });
      setShowCreateForm(false);
    } catch (error: any) {
      toast({
        title: "Error creating discussion",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectDiscussion = async (discussion: DiscussionWithAuthor) => {
    if (replyChannelRef.current) {
      supabase.removeChannel(replyChannelRef.current);
      replyChannelRef.current = null;
    }
    setSelectedDiscussion(discussion);
    setLoadingReplies(true);

    try {
      const { data: repliesData, error: repliesError } = await supabase
        .from('discussion_replies')
        .select('*')
        .eq('discussion_id', discussion.id)
        .order('created_at', { ascending: true });

      if (repliesError) throw repliesError;

      if (repliesData.length === 0) {
        setReplies([]);
        setLoadingReplies(false);
        return;
      }

      const userIds = [...new Set(repliesData.map(r => r.user_id))];
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('id', userIds);

      if (profilesError) throw profilesError;

      const profileMap = new Map(profilesData.map(p => [p.id, { full_name: p.full_name, role: p.role }]));

      const repliesWithAuthors: ReplyWithAuthor[] = repliesData.map(reply => {
        const profile = profileMap.get(reply.user_id);
        return {
          ...reply,
          author_name: profile?.full_name || 'Unknown',
          author_role: profile?.role || 'Unknown',
        };
      });

      setReplies(repliesWithAuthors);

      const replyChannel = supabase.channel('replies-' + discussion.id);
      replyChannel
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'discussion_replies',
          filter: `discussion_id=eq.${discussion.id}`
        }, handleNewReply)
        .on('postgres_changes', {
          event: 'DELETE',
          schema: 'public',
          table: 'discussion_replies',
          filter: `discussion_id=eq.${discussion.id}`
        }, handleReplyDelete)
        .subscribe();
      replyChannelRef.current = replyChannel;
    } catch (error: any) {
      toast({
        title: "Error loading replies",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoadingReplies(false);
    }
  };

  const handlePostReply = async () => {
    if (!replyContent.trim()) {
      toast({
        title: "Validation error",
        description: "Please enter a reply",
        variant: "destructive",
      });
      return;
    }

    if (!selectedDiscussion) return;

    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('discussion_replies')
        .insert({
          discussion_id: selectedDiscussion.id,
          user_id: user.id,
          content: replyContent.trim(),
        });

      if (error) throw error;

      // Create notification for discussion owner if different from reply author
      if (user.id !== selectedDiscussion.user_id) {
        try {
          await supabase.from('notifications').insert({
            user_id: selectedDiscussion.user_id,
            type: 'discussion_reply',
            title: 'New Reply to Your Discussion',
            message: `${profile?.full_name || 'Someone'} replied to your discussion "${selectedDiscussion.title}".`,
            course_id: selectedDiscussion.course_id,
          });
        } catch (notificationError) {
          // Silently handle notification errors - don't block reply posting
          console.warn('Failed to create notification:', notificationError);
        }
      }

      toast({
        title: "Reply posted successfully",
        description: "Your reply has been added",
      });

      setReplyContent('');
    } catch (error: any) {
      toast({
        title: "Error posting reply",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDiscussion = async (discussionId: string) => {
    if (!window.confirm('Are you sure you want to delete this discussion?')) return;

    try {
      const { error } = await supabase
        .from('discussions')
        .delete()
        .eq('id', discussionId);

      if (error) throw error;

      toast({
        title: "Discussion deleted",
        description: "The discussion has been removed",
      });
    } catch (error: any) {
      toast({
        title: "Error deleting discussion",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (!window.confirm('Are you sure you want to delete this reply?')) return;

    try {
      const { error } = await supabase
        .from('discussion_replies')
        .delete()
        .eq('id', replyId);

      if (error) throw error;

      setReplies(prev => prev.filter(r => r.id !== replyId));
      setDiscussions(prev => prev.map(d => d.id === selectedDiscussion?.id ? { ...d, reply_count: d.reply_count - 1 } : d ));
      if (selectedDiscussion) {
        setSelectedDiscussion(prev => prev ? { ...prev, reply_count: prev.reply_count - 1 } : null);
      }

      toast({
        title: "Reply deleted",
        description: "The reply has been removed",
      });
    } catch (error: any) {
      toast({
        title: "Error deleting reply",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const filteredDiscussions = discussions.filter(d => {
    const matchesSearch = d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         d.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === 'all' || d.user_id === profile?.id;
    return matchesSearch && matchesTab;
  });

  const isTeacher = profile?.role === 'teacher';

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Bar */}
      <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center space-x-4">
              <GraduationCap className="h-8 w-8 text-primary" />
              <span className="text-xl font-bold">GoldenSpire Learn</span>
            </div>

            <div className="flex items-center space-x-4">
              {isTeacher ? (
                <>
                  <Button variant="ghost" onClick={() => navigate('/teacher/dashboard')}>
                    Dashboard
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/teacher/courses')}>
                    My Courses
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/teacher/assignments')}>
                    Assignments
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => navigate('/student/dashboard')}>
                    Dashboard
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/student/courses')}>
                    My Courses
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/student/assignments')}>
                    Assignments
                  </Button>
                </>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
                      {profile ? getInitials(profile.full_name) : 'U'}
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {profile?.full_name || 'User'}
                      </p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {profile?.email || ''}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} disabled={isLoggingOut}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Page Header */}
        <div className="space-y-4">
          <Button
            variant="ghost"
            onClick={() => navigate(isTeacher ? `/teacher/courses/${courseId}` : `/student/courses/${courseId}`)}
            className="mb-4"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Course
          </Button>

          <div>
            <h1 className="text-4xl font-bold">Course Discussions</h1>
            <p className="text-muted-foreground">Discuss topics and ask questions about this course</p>
          </div>
        </div>

        {/* Search and Filter Section */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search discussions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button variant="hero" onClick={() => setShowCreateForm(true)}>
              New Discussion
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'all' | 'my-posts')}>
          <TabsList>
            <TabsTrigger value="all">All Discussions</TabsTrigger>
            <TabsTrigger value="my-posts">My Posts</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Create Discussion Form */}
        {showCreateForm && (
          <Card>
            <CardHeader>
              <CardTitle>Create New Discussion</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="title">Discussion Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., Question about Assignment 1"
                  value={newDiscussion.title}
                  onChange={(e) => setNewDiscussion(prev => ({ ...prev, title: e.target.value }))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="content">Discussion Content</Label>
                <Textarea
                  id="content"
                  placeholder="Describe your question or topic..."
                  value={newDiscussion.content}
                  onChange={(e) => setNewDiscussion(prev => ({ ...prev, content: e.target.value }))}
                  className="min-h-[120px]"
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setShowCreateForm(false)}>
                  Cancel
                </Button>
                <Button variant="hero" onClick={handleCreateDiscussion} disabled={submitting}>
                  {submitting ? 'Posting...' : 'Post Discussion'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Loading State */}
        {loading && (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <Card className="p-8 text-center">
            <CardContent>
              <p className="text-destructive">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && filteredDiscussions.length === 0 && (
          <Card className="p-8 text-center">
            <CardContent className="space-y-4">
              <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto" />
              <div>
                <h3 className="text-lg font-semibold">No discussions yet</h3>
                <p className="text-muted-foreground">
                  Start a discussion to engage with your classmates and instructor
                </p>
              </div>
              <Button variant="hero" onClick={() => setShowCreateForm(true)}>
                Create Discussion
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Discussions List */}
        {!loading && !error && filteredDiscussions.length > 0 && (
          <div className="space-y-4">
            {filteredDiscussions.map((discussion) => (
              <Card key={discussion.id} className="hover:border-primary/40 transition-all">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-xl font-semibold mb-2">
                        {discussion.title}
                      </CardTitle>
                      <CardDescription className="line-clamp-3">
                        {discussion.content}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center space-x-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                          {getInitials(discussion.author_name)}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{discussion.author_name}</p>
                          <Badge variant={discussion.author_role === 'teacher' ? 'default' : 'secondary'}>
                            {discussion.author_role}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 text-muted-foreground">
                        <MessageSquare className="h-4 w-4" />
                        <span className="text-sm">{discussion.reply_count} replies</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {new Date(discussion.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex space-x-2">
                      <Button variant="default" onClick={() => handleSelectDiscussion(discussion)}>
                        View Discussion
                      </Button>
                      {(discussion.user_id === profile?.id || isTeacher) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteDiscussion(discussion.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}

        {/* Discussion Detail View */}
        {selectedDiscussion && (
          <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
              <CardHeader className="flex-shrink-0">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-2xl mb-2">{selectedDiscussion.title}</CardTitle>
                    <div className="flex items-center space-x-2 mb-4">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                        {getInitials(selectedDiscussion.author_name)}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{selectedDiscussion.author_name}</p>
                        <Badge variant={selectedDiscussion.author_role === 'teacher' ? 'default' : 'secondary'}>
                          {selectedDiscussion.author_role}
                        </Badge>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {new Date(selectedDiscussion.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <Button variant="ghost" onClick={() => {
                    setSelectedDiscussion(null);
                    setReplies([]);
                    if (replyChannelRef.current) {
                      supabase.removeChannel(replyChannelRef.current);
                      replyChannelRef.current = null;
                    }
                  }}>
                    ×
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto space-y-6">
                <div className="prose max-w-none">
                  <p className="whitespace-pre-wrap">{selectedDiscussion.content}</p>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-semibold mb-4">
                    Replies ({replies.length})
                  </h3>

                  {loadingReplies ? (
                    <div className="space-y-4">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Card key={i}>
                          <CardContent className="pt-4">
                            <div className="flex items-start space-x-3">
                              <Skeleton className="h-8 w-8 rounded-full" />
                              <div className="flex-1 space-y-2">
                                <Skeleton className="h-4 w-1/4" />
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-3/4" />
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : replies.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No replies yet. Be the first to reply!
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {replies.map((reply) => (
                        <Card key={reply.id}>
                          <CardContent className="pt-4">
                            <div className="flex items-start space-x-3">
                              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                                {getInitials(reply.author_name)}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-2">
                                  <p className="text-sm font-medium">{reply.author_name}</p>
                                  <Badge variant={reply.author_role === 'teacher' ? 'default' : 'secondary'}>
                                    {reply.author_role}
                                  </Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(reply.created_at).toLocaleDateString()}
                                  </span>
                                </div>
                                <p className="text-sm whitespace-pre-wrap">{reply.content}</p>
                                <div className="flex justify-end mt-2">
                                  {(reply.user_id === profile?.id || isTeacher) && (
                                    <Button variant="ghost" size="sm" onClick={() => handleDeleteReply(reply.id)}>
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>

                <Separator />

                <div>
                  <Label htmlFor="reply">Post a Reply</Label>
                  <Textarea
                    id="reply"
                    placeholder="Write your reply..."
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    className="mt-2"
                  />
                  <Button
                    variant="hero"
                    onClick={handlePostReply}
                    disabled={submitting}
                    className="mt-2"
                  >
                    {submitting ? 'Posting...' : 'Post Reply'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default Discussions;
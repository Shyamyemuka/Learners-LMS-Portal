import { useState, useEffect } from 'react';
import { Bell, Check, Trash2, X, FileText, Trophy, MessageSquare } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNotifications, Notification } from '@/hooks/useNotifications';
import { useProfile } from '@/hooks/useProfile';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

const NotificationCenter = () => {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [preferences, setPreferences] = useState({
    assignment_notifications: true,
    grade_notifications: true,
    discussion_notifications: true,
  });

  const navigate = useNavigate();
  const { profile } = useProfile();
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, deleteNotification } = useNotifications();

  useEffect(() => {
    const loadPreferences = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const stored = localStorage.getItem('notification_preferences_' + user.id);
        if (stored) {
          setPreferences(JSON.parse(stored));
        }
      }
    };
    loadPreferences();
  }, []);

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }

    switch (notification.type) {
      case 'assignment':
        navigate(profile?.role === 'teacher' ? '/teacher/assignments' : '/student/assignments');
        break;
      case 'grade':
        navigate(profile?.role === 'teacher' ? '/teacher/assignments' : '/student/grades');
        break;
      case 'discussion_reply':
        if (notification.course_id) {
          navigate(profile?.role === 'teacher' ? `/teacher/courses/${notification.course_id}/discussions` : `/student/courses/${notification.course_id}/discussions`);
        } else {
          navigate(profile?.role === 'teacher' ? '/teacher/courses' : '/student/courses');
        }
        break;
      default:
        break;
    }
    setOpen(false);
  };

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case 'assignment':
        return <FileText className="h-4 w-4" />;
      case 'grade':
        return <Trophy className="h-4 w-4" />;
      case 'discussion_reply':
        return <MessageSquare className="h-4 w-4" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  const filteredNotifications = notifications.filter(n => {
    if (n.type === 'assignment') return preferences.assignment_notifications;
    if (n.type === 'grade') return preferences.grade_notifications;
    if (n.type === 'discussion_reply') return preferences.discussion_notifications;
    return true;
  });

  const filteredUnreadCount = filteredNotifications.filter(n => !n.is_read).length;

  const displayedNotifications = activeTab === 'unread'
    ? filteredNotifications.filter(n => !n.is_read)
    : filteredNotifications;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center text-xs p-0"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 z-50">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-lg">Notifications</h3>
            <span className="text-sm text-muted-foreground">({filteredUnreadCount} unread)</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllAsRead}
              disabled={filteredUnreadCount === 0}
            >
              Mark all as read
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'all' | 'unread')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="all">All ({filteredNotifications.length})</TabsTrigger>
            <TabsTrigger value="unread">Unread ({filteredUnreadCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        <ScrollArea className="h-96">
          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : displayedNotifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                {activeTab === 'unread' ? 'No unread notifications' :
                 filteredNotifications.length === 0 && notifications.length > 0 ?
                 'All notification types are disabled. Visit settings to enable notifications.' :
                 'You\'re all caught up!'}
              </p>
            </div>
          ) : (
            <div className="p-2">
              {displayedNotifications.map((notification, index) => (
                <div key={notification.id}>
                  <div
                    className="flex items-start space-x-3 p-3 rounded-lg hover:bg-accent transition-colors cursor-pointer"
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <div className="flex-shrink-0 mt-1">
                      {getNotificationIcon(notification.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{notification.title}</p>
                      <p className="text-sm text-muted-foreground line-clamp-2">{notification.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(notification.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex flex-col space-y-1">
                      {!notification.is_read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            markAsRead(notification.id);
                          }}
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteNotification(notification.id);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  {index < displayedNotifications.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="p-4 border-t">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              navigate('/settings/notifications');
              setOpen(false);
            }}
          >
            Notification settings
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationCenter;
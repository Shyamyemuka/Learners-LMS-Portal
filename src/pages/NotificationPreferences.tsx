import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { GraduationCap, ArrowLeft, Bell, LogOut, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useProfile } from "@/hooks/useProfile";
import { getInitials } from "@/lib/string";

const NotificationPreferences = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile, isLoading: isLoadingProfile } = useProfile();
  const [preferences, setPreferences] = useState({
    assignment_notifications: true,
    grade_notifications: true,
    discussion_notifications: true,
  });

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast({
        title: "Logged out",
        description: "You have been successfully logged out",
      });
      navigate("/");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setIsLoggingOut(false);
    }
  };

  useEffect(() => {
    const loadPreferences = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const stored = localStorage.getItem(
          "notification_preferences_" + user.id
        );
        if (stored) {
          setPreferences(JSON.parse(stored));
        }
      }
    };
    loadPreferences();
  }, []);

  const savePreferences = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      localStorage.setItem(
        "notification_preferences_" + user.id,
        JSON.stringify(preferences)
      );
      toast({
        title: "Preferences saved",
        description: "Your notification preferences have been updated",
      });
    }
  };

  const resetToDefaults = () => {
    setPreferences({
      assignment_notifications: true,
      grade_notifications: true,
      discussion_notifications: true,
    });
  };

  // treat any non-student as teacher-like (teacher/admin/master_admin)
  const isStudent = profile?.role === "student";

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b border-border bg-card/50 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-7 w-7 text-primary" />
              <span className="text-xl font-bold bg-gradient-gold bg-clip-text text-transparent">
                Learners' LMS
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  navigate(
                    isStudent ? "/student/dashboard" : "/teacher/dashboard"
                  )
                }
                disabled={isLoadingProfile}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-10 w-10 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center cursor-pointer hover:border-primary/60 transition-colors !ring-offset-0"
                    aria-label="Open profile menu">
                    <span className="text-sm font-semibold text-primary">
                      {getInitials(profile?.full_name || "")}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex items-center gap-2">
                    <LogOut className="h-4 w-4" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Page Header */}
        <div className="text-center">
          <Bell className="h-12 w-12 text-primary mx-auto mb-4" />
          <h1 className="text-4xl font-bold mb-2">Notification Preferences</h1>
          <p className="text-muted-foreground">
            Manage how you receive notifications
          </p>
        </div>

        {/* Preferences Form */}
        <div className="max-w-2xl mx-auto">
          <Card className="p-8">
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-4">Notification Types</h2>

                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label
                        htmlFor="assignment-notifications"
                        className="text-base font-medium">
                        Assignment Notifications
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Receive notifications when new assignments are posted
                      </p>
                    </div>
                    <Switch
                      id="assignment-notifications"
                      checked={preferences.assignment_notifications}
                      onCheckedChange={(checked) =>
                        setPreferences((prev) => ({
                          ...prev,
                          assignment_notifications: checked,
                        }))
                      }
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label
                        htmlFor="grade-notifications"
                        className="text-base font-medium">
                        Grade Notifications
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Receive notifications when your assignments are graded
                      </p>
                    </div>
                    <Switch
                      id="grade-notifications"
                      checked={preferences.grade_notifications}
                      onCheckedChange={(checked) =>
                        setPreferences((prev) => ({
                          ...prev,
                          grade_notifications: checked,
                        }))
                      }
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label
                        htmlFor="discussion-notifications"
                        className="text-base font-medium">
                        Discussion Notifications
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Receive notifications when someone replies to your
                        discussions
                      </p>
                    </div>
                    <Switch
                      id="discussion-notifications"
                      checked={preferences.discussion_notifications}
                      onCheckedChange={(checked) =>
                        setPreferences((prev) => ({
                          ...prev,
                          discussion_notifications: checked,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="flex gap-4">
                <Button
                  variant="outline"
                  onClick={resetToDefaults}
                  className="flex-1">
                  Reset to Defaults
                </Button>
                <Button
                  variant="hero"
                  onClick={savePreferences}
                  className="flex-1">
                  Save Preferences
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default NotificationPreferences;

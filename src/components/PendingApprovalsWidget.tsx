import { useState, useEffect } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { supabase, callEdgeFunction } from '@/integrations/supabase/client';
import { Tables } from '@/integrations/supabase/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { UserCheck, Clock, Mail, Briefcase, Check, X } from 'lucide-react';

interface PendingApprovalsWidgetProps {
  onApprovalUpdate?: () => void;
}

const PendingApprovalsWidget: React.FC<PendingApprovalsWidgetProps> = ({ onApprovalUpdate }) => {
  const [pendingApprovals, setPendingApprovals] = useState<Tables<'pending_approvals'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [processingUserId, setProcessingUserId] = useState<string | null>(null);
  const [dialogState, setDialogState] = useState<{
    isOpen: boolean;
    action: 'approve' | 'reject' | null;
    userId: string;
    userName: string;
  }>({
    isOpen: false,
    action: null,
    userId: '',
    userName: '',
  });
  const { profile } = useProfile();
  const { toast } = useToast();

  useEffect(() => {
    const fetchPendingApprovals = async () => {
      try {
        const { data, error } = await supabase
          .from('pending_approvals')
          .select('*')
          .limit(20)
          .order('created_at', { ascending: false });
        if (error) throw error;
        const fetchedData = data || [];
        setHasMore(fetchedData.length === 20);
        let filteredData = fetchedData;
        const ENABLE_CLIENT_SIDE_FILTERING = false; // Set to true to enable client-side role-based filtering
        if (ENABLE_CLIENT_SIDE_FILTERING && profile && profile.role !== 'master_admin') {
          filteredData = fetchedData.filter(approval => approval.requested_role === 'student');
        }
        setPendingApprovals(filteredData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setIsLoading(false);
      }
    };
    fetchPendingApprovals();
  }, [profile]);

  const formatDate = (dateString: string | null): string => {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffDays > 0) return `${diffDays} days ago`;
    if (diffHours > 0) return `${diffHours} hours ago`;
    return date.toLocaleDateString();
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'master_admin': return 'destructive';
      case 'admin': return 'default';
      case 'teacher': return 'secondary';
      case 'student': return 'outline';
      default: return 'outline';
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case 'master_admin': return 'Master Admin';
      case 'admin': return 'Admin';
      case 'teacher': return 'Teacher';
      case 'student': return 'Student';
      default: return role;
    }
  };

  const openConfirmDialog = (action: 'approve' | 'reject', userId: string, userName: string) => {
    setDialogState({
      isOpen: true,
      action,
      userId,
      userName,
    });
  };

  const closeDialog = () => {
    setDialogState({
      isOpen: false,
      action: null,
      userId: '',
      userName: '',
    });
  };

  const handleApprove = async (userId: string) => {
    setProcessingUserId(userId);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase.rpc('approve_pending_user', {
        p_user_id: userId,
      });

      if (error) throw error;

      const result = data as unknown as { success: boolean; message: string };
      if (result.success) {
        toast({
          title: 'User Approved',
          description: result.message,
        });
        setPendingApprovals(prev => prev.filter(approval => approval.user_id !== userId));
        onApprovalUpdate?.();
      } else {
        toast({
          title: 'Approval Failed',
          description: result.message,
          variant: 'destructive',
        });
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'An error occurred',
        variant: 'destructive',
      });
    } finally {
      setProcessingUserId(null);
      closeDialog();
    }
  };

  const handleReject = async (userId: string) => {
    setProcessingUserId(userId);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase.rpc('reject_pending_user', {
        p_user_id: userId,
      });

      if (error) throw error;

      const result = data as unknown as { success: boolean; message: string };
      if (result.success) {
        // After successful rejection, attempt to delete the user account
        try {
          const deleteResult = await callEdgeFunction('delete_user', {
            user_id: userId,
            reason: 'Rejected pending approval'
          });

          if (deleteResult.success) {
            toast({
              title: 'User Rejected and Account Deleted',
              description: 'User has been rejected and their account has been deleted.',
            });
          } else {
            toast({
              title: 'User Rejected',
              description: 'User rejected, but account deletion failed. Please retry from Admin tools.',
              variant: 'destructive',
            });
          }
        } catch (deleteErr) {
          console.error('Error deleting user account:', deleteErr);
          toast({
            title: 'User Rejected',
            description: 'User rejected, but account deletion failed. Please retry from Admin tools.',
            variant: 'destructive',
          });
        }

        setPendingApprovals(prev => prev.filter(approval => approval.user_id !== userId));
        onApprovalUpdate?.();
      } else {
        toast({
          title: 'Rejection Failed',
          description: result.message,
          variant: 'destructive',
        });
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'An error occurred',
        variant: 'destructive',
      });
    } finally {
      setProcessingUserId(null);
      closeDialog();
    }
  };

  const handleDialogConfirm = () => {
    if (dialogState.action === 'approve') {
      handleApprove(dialogState.userId);
    } else if (dialogState.action === 'reject') {
      handleReject(dialogState.userId);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5" />
            Pending Approvals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5" />
            Pending Approvals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-red-500">{error}</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCheck className="h-5 w-5" />
          Pending Approvals
        </CardTitle>
      </CardHeader>
      <CardContent>
        {pendingApprovals.length === 0 ? (
          <div className="text-center text-muted-foreground">No pending approvals</div>
        ) : (
          <div className="space-y-4">
            {pendingApprovals.map((approval, index) => (
              <div key={approval.id} className={`pb-4 ${index < pendingApprovals.length - 1 ? 'border-b' : ''}`}>
                <div className="font-medium">{approval.full_name}</div>
                <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                  <Mail className="h-4 w-4" />
                  {approval.email}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={getRoleBadgeVariant(approval.requested_role)}>
                    {getRoleDisplayName(approval.requested_role)}
                  </Badge>
                </div>
                {approval.expertise && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                    <Briefcase className="h-4 w-4" />
                    {approval.expertise}
                  </div>
                )}
                <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                  <Clock className="h-4 w-4" />
                  {formatDate(approval.created_at)}
                </div>
                <div className="flex gap-2 mt-3">
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => openConfirmDialog('approve', approval.user_id, approval.full_name)}
                    disabled={processingUserId === approval.user_id}
                    className="text-xs"
                  >
                    <Check className="h-3 w-3 mr-1" />
                    {processingUserId === approval.user_id ? 'Processing...' : 'Approve'}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => openConfirmDialog('reject', approval.user_id, approval.full_name)}
                    disabled={processingUserId === approval.user_id}
                    className="text-xs"
                  >
                    <X className="h-3 w-3 mr-1" />
                    {processingUserId === approval.user_id ? 'Processing...' : 'Reject'}
                  </Button>
                </div>
              </div>
            ))}
            {hasMore && <div className="text-sm text-muted-foreground mt-2">Showing first 20 approvals. More may exist.</div>}
          </div>
        )}
      </CardContent>
      <AlertDialog open={dialogState.isOpen} onOpenChange={(open) => !open && closeDialog()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Confirm {dialogState.action === 'approve' ? 'Approval' : 'Rejection'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dialogState.action === 'approve'
                ? `This will grant access to ${dialogState.userName} and assign them the requested role.`
                : `This will reject the request and attempt to delete ${dialogState.userName}'s account.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDialogConfirm}
              disabled={processingUserId !== null}
              className={dialogState.action === 'reject' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}
            >
              {processingUserId !== null ? 'Processing...' : 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

export default PendingApprovalsWidget;
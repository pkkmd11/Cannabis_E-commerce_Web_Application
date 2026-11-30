import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { z } from 'zod';
import { apiRequest } from '@/lib/queryClient';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { useAdminSession } from '@/hooks/useAdminSession';
import { queryClient, ADMIN_SESSION_KEY } from '@/lib/queryClient';
import { ADMIN_PASSWORD_MIN_LENGTH, ADMIN_PASSWORD_MAX_LENGTH, passwordPolicyError } from '@shared/adminSecurity';

const settingsFormSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newUsername: z.string().min(3, 'Username must be at least 3 characters').optional().or(z.literal('')),
  newPassword: z.string().min(ADMIN_PASSWORD_MIN_LENGTH, 'Password must be at least 8 characters').max(ADMIN_PASSWORD_MAX_LENGTH).optional().or(z.literal('')),
  confirmPassword: z.string().optional(),
}).refine((data) => {
  if (data.newPassword && data.newPassword !== data.confirmPassword) {
    return false;
  }
  return true;
}, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type SettingsFormData = z.infer<typeof settingsFormSchema>;

export function AdminSettings() {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });
  const session = useAdminSession();
  const currentUsername = session.data?.admin.username || '';

  const togglePasswordVisibility = (field: keyof typeof visiblePasswords) => {
    setVisiblePasswords((current) => ({ ...current, [field]: !current[field] }));
  };

  const form = useForm<SettingsFormData>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
      currentPassword: '',
      newUsername: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const handleSubmit = async (data: SettingsFormData) => {
    try {
      setIsSubmitting(true);
      if (data.newPassword !== '') {
        const message = passwordPolicyError(data.newPassword || '', data.newUsername?.trim() || currentUsername);
        if (message) { form.setError('newPassword', { message }); return; }
      }
      if (!data.newUsername?.trim() && !data.newPassword) {
        form.setError('newUsername', { message: 'Enter a new username or password' });
        return;
      }

      // Only send fields that have values
      const updateData: any = {
        currentPassword: data.currentPassword,
      };

      if (data.newUsername && data.newUsername.trim() !== '') {
        updateData.newUsername = data.newUsername.trim();
      }

      if (data.newPassword !== undefined && data.newPassword !== '') {
        updateData.newPassword = data.newPassword;
      }

      const response = await apiRequest('POST', '/api/admin/update-credentials', updateData);
      const result = await response.json();

      if (response.ok) {
        toast({
          title: "Success",
          description: result.message || "Credentials updated successfully",
        });

        queryClient.setQueryData(ADMIN_SESSION_KEY, result);
        await queryClient.invalidateQueries({ queryKey: ADMIN_SESSION_KEY });

        // Reset form
        form.reset();
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to update credentials",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="admin-management min-w-0 space-y-5" data-testid="page-admin-settings">
      <header className="min-w-0">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Account Security</h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Manage your administrator sign-in details. Changes require your current password.
            </p>
          </div>
        </div>
      </header>

      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl">Administrator credentials</CardTitle>
          <CardDescription className="leading-relaxed">
            Leave an optional field blank to keep that credential unchanged.
          </CardDescription>
        </CardHeader>
        <CardContent className="min-w-0 p-4 pt-0 sm:p-6 sm:pt-0">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="min-w-0 space-y-5">
              <div
                className="flex min-w-0 flex-col gap-3 rounded-xl border bg-muted/40 p-4 sm:flex-row sm:items-center"
                data-testid="admin-session-identity"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-background text-primary">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Current username
                  </p>
                  <p className="mt-1 break-words font-semibold text-foreground" data-testid="text-current-username">
                    {currentUsername}
                  </p>
                </div>
                <Badge variant="outline" className="w-fit shrink-0">Verified session</Badge>
              </div>

              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem className="min-w-0">
                    <FormLabel htmlFor="current-password">Current password <span aria-hidden="true">*</span></FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          id="current-password"
                          type={visiblePasswords.currentPassword ? 'text' : 'password'}
                          placeholder="Enter your current password"
                          autoComplete="current-password"
                          className="h-11 w-full min-w-0 pl-10 pr-12"
                          {...field}
                          data-testid="input-current-password"
                        />
                      </FormControl>
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <Button
                        type="button"
                        variant="ghost"
                        className="absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md"
                        onClick={() => togglePasswordVisibility('currentPassword')}
                        aria-label={`${visiblePasswords.currentPassword ? 'Hide' : 'Show'} current password`}
                        aria-controls="current-password"
                        data-testid="button-toggle-current-password"
                      >
                        {visiblePasswords.currentPassword
                          ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                          : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </Button>
                    </div>
                    <FormDescription>Required to verify your identity before making changes.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="border-t pt-5">
                <h2 className="text-base font-semibold">New sign-in details</h2>
                <p className="mt-1 mb-4 text-sm leading-relaxed text-muted-foreground">
                  Change your username, password, or both. Leave unchanged fields blank.
                </p>

                <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="newUsername"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel htmlFor="new-username">New username <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
                        <FormControl>
                          <Input
                            id="new-username"
                            type="text"
                            placeholder="Enter a new username"
                            autoComplete="username"
                            className="h-11 w-full min-w-0"
                            {...field}
                            data-testid="input-new-username"
                          />
                        </FormControl>
                        <FormDescription>Must be at least 3 characters.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel htmlFor="new-password">New password <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
                        <div className="relative">
                          <FormControl>
                            <Input
                              id="new-password"
                              type={visiblePasswords.newPassword ? 'text' : 'password'}
                              placeholder="Enter a new password"
                              autoComplete="new-password"
                              className="h-11 w-full min-w-0 pl-10 pr-12"
                              {...field}
                              data-testid="input-new-password"
                            />
                          </FormControl>
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                          <Button
                            type="button"
                            variant="ghost"
                            className="absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md"
                            onClick={() => togglePasswordVisibility('newPassword')}
                            aria-label={`${visiblePasswords.newPassword ? 'Hide' : 'Show'} new password`}
                            aria-controls="new-password"
                            data-testid="button-toggle-new-password"
                          >
                            {visiblePasswords.newPassword
                              ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                              : <Eye className="h-4 w-4" aria-hidden="true" />}
                          </Button>
                        </div>
                        <FormDescription>
                          Use 8–128 characters. Spaces and symbols are allowed; do not use your username.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel htmlFor="confirm-password">Confirm new password</FormLabel>
                        <div className="relative">
                          <FormControl>
                            <Input
                              id="confirm-password"
                              type={visiblePasswords.confirmPassword ? 'text' : 'password'}
                              placeholder="Confirm your new password"
                              autoComplete="new-password"
                              className="h-11 w-full min-w-0 pl-10 pr-12"
                              {...field}
                              disabled={!form.watch('newPassword')}
                              data-testid="input-confirm-password"
                            />
                          </FormControl>
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                          <Button
                            type="button"
                            variant="ghost"
                            className="absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md"
                            onClick={() => togglePasswordVisibility('confirmPassword')}
                            aria-label={`${visiblePasswords.confirmPassword ? 'Hide' : 'Show'} confirm password`}
                            aria-controls="confirm-password"
                            data-testid="button-toggle-confirm-password"
                            disabled={!form.watch('newPassword')}
                          >
                            {visiblePasswords.confirmPassword
                              ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                              : <Eye className="h-4 w-4" aria-hidden="true" />}
                          </Button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto"
                  onClick={() => form.reset()}
                  disabled={isSubmitting}
                  data-testid="button-cancel-settings"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="min-h-11 w-full sm:w-auto"
                  disabled={isSubmitting}
                  data-testid="button-save-settings"
                >
                  {isSubmitting ? 'Updating…' : 'Update credentials'}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

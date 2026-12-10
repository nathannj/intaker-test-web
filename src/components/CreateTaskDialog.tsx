import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { createTask, type TaskDto, type TeamMemberDto, type ErrorResponse } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { parseStoryPoints, STORY_POINTS_MAX, STORY_POINTS_MIN } from "@/lib/storyPoints";

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sprintId: string;
  statusKey: string;
  members: TeamMemberDto[];
  currentUserId: string;
  onCreated: (task: TaskDto) => void;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  sprintId,
  statusKey,
  members,
  currentUserId,
  onCreated,
}: CreateTaskDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    assigneeId: currentUserId,
    storyPoints: "",
  });
  const storyPoints = parseStoryPoints(form.storyPoints);

  // Preselect current user if they're in the team or are an admin
  useEffect(() => {
    if (open) {
      const isMember = members.some((m) => m.id === currentUserId);
      setForm({ title: "", description: "", assigneeId: (isMember || isAdmin) ? currentUserId : "", storyPoints: "" });
    }
  }, [open, currentUserId, members, isAdmin]);

  const handleCreate = async () => {
    if (!form.title.trim() || !storyPoints.ok) return;
    setSaving(true);
    try {
      const task = await createTask({
        title: form.title.trim(),
        description: form.description.trim() || null,
        assigneeId: form.assigneeId || null,
        sprintId,
        storyPoints: storyPoints.value,
      });
      toast({ title: "Task created" });
      onCreated(task);
      onOpenChange(false);
      setForm({ title: "", description: "", assigneeId: currentUserId, storyPoints: "" });
    } catch (err) {
      const apiErr = err as ErrorResponse;
      toast({
        variant: "destructive",
        title: "Failed to create task",
        description: apiErr.message || "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
          <DialogDescription>Add a new task to this sprint.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              placeholder="Task title"
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-desc">Description</Label>
            <Textarea
              id="task-desc"
              placeholder="Optional description"
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-assignee">Assignee</Label>
            <Select
              value={form.assigneeId || "__none__"}
              onValueChange={(val) => setForm((f) => ({ ...f, assigneeId: val === "__none__" ? "" : val }))}
            >
              <SelectTrigger id="task-assignee">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__" className="text-muted-foreground italic">
                  — Unassigned —
                </SelectItem>
                <SelectSeparator />
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-points">Story Points</Label>
            <Input
              id="task-points"
              type="text"
              inputMode="numeric"
              placeholder="Unestimated"
              className="w-32"
              value={form.storyPoints}
              onChange={(e) => setForm((f) => ({ ...f, storyPoints: e.target.value }))}
              aria-invalid={!storyPoints.ok}
              aria-describedby="task-points-hint"
            />
            <p id="task-points-hint" className={`text-xs ${storyPoints.ok ? "text-muted-foreground" : "text-destructive"}`}>
              {storyPoints.ok ? `Optional. Whole number ${STORY_POINTS_MIN}–${STORY_POINTS_MAX}.` : storyPoints.error}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={saving || !form.title.trim() || !storyPoints.ok}>
            {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

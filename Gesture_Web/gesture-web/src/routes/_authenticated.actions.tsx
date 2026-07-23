import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Hand, Loader2, Plus, ArrowRight, Cpu } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { Action, ActionDeviceMap, Device, Gesture, GestureActionMap } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/actions")({
  component: ActionsPage,
});

function ActionsPage() {
  const qc = useQueryClient();
  const gesturesQ = useQuery({ queryKey: ["gestures"], queryFn: () => api<Gesture[]>(endpoints.gestures) });
  const actionsQ = useQuery({ queryKey: ["actions"], queryFn: () => api<Action[]>(endpoints.actions) });
  const devicesQ = useQuery({ queryKey: ["devices"], queryFn: () => api<Device[]>(endpoints.devices) });
  const gaMapQ = useQuery({ queryKey: ["gesture-action-map"], queryFn: () => api<GestureActionMap[]>(endpoints.gestureActionMap) });
  const adMapQ = useQuery({ queryKey: ["action-device-map"], queryFn: () => api<ActionDeviceMap[]>(endpoints.actionDeviceMap) });

  const [open, setOpen] = useState(false);

  const mappings = useMemo(() => {
    if (!gaMapQ.data || !gesturesQ.data || !actionsQ.data) return [];
    return gaMapQ.data.map((m) => {
      const gesture = gesturesQ.data.find((g) => g.id === m.gesture_id);
      const action = actionsQ.data.find((a) => a.id === m.action_id);
      const deviceIds = adMapQ.data?.filter((x) => x.action_id === m.action_id).map((x) => x.device_id) ?? [];
      const devices = deviceIds.map((id) => devicesQ.data?.find((d) => d.id === id)).filter(Boolean) as Device[];
      return { id: m.id, gesture, action, devices };
    });
  }, [gaMapQ.data, gesturesQ.data, actionsQ.data, adMapQ.data, devicesQ.data]);

  const err = gesturesQ.error || actionsQ.error || devicesQ.error || gaMapQ.error || adMapQ.error;

  return (
    <AppShell title="Actions">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Map a gesture + motion to an action, then route it to devices.</p>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> New mapping</Button>
            </SheetTrigger>
            <NewMappingSheet
              onClose={() => setOpen(false)}
              gestures={gesturesQ.data ?? []}
              actions={actionsQ.data ?? []}
              devices={devicesQ.data ?? []}
              onCreated={() => {
                qc.invalidateQueries({ queryKey: ["gesture-action-map"] });
                qc.invalidateQueries({ queryKey: ["action-device-map"] });
                qc.invalidateQueries({ queryKey: ["gestures"] });
                qc.invalidateQueries({ queryKey: ["actions"] });
                setOpen(false);
              }}
            />
          </Sheet>
        </div>

        {err ? <ErrorState error={err} onRetry={() => { gesturesQ.refetch(); actionsQ.refetch(); devicesQ.refetch(); gaMapQ.refetch(); adMapQ.refetch(); }} /> : null}

        {mappings.length === 0 ? (
          <EmptyState
            icon={<Hand className="h-8 w-8" />}
            title="No mappings yet"
            description="Combine a gesture with an action and target one or more devices."
            action={<Button size="sm" onClick={() => setOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> New mapping</Button>}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {mappings.map((m) => (
              <Card key={m.id} className="p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2 py-1 text-accent-foreground">
                    <Hand className="h-3.5 w-3.5" />
                    <span className="font-medium">{m.gesture?.pose ?? "—"}</span>
                    <span className="text-muted-foreground">+</span>
                    <span className="font-medium">{m.gesture?.motion ?? "—"}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-semibold">{m.action?.action_code ?? "—"}</span>
                </div>
                {m.action?.description ? (
                  <div className="mt-1 text-[11px] text-muted-foreground">{m.action.description}</div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.devices.length > 0 ? m.devices.map((d) => (
                    <span key={d.id} className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px]">
                      <Cpu className="h-3 w-3 text-muted-foreground" /> {d.name ?? d.device_id}
                    </span>
                  )) : <span className="text-[11px] text-muted-foreground">No devices assigned</span>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function NewMappingSheet({
  onClose, gestures, actions, devices, onCreated,
}: {
  onClose: () => void;
  gestures: Gesture[]; actions: Action[]; devices: Device[];
  onCreated: () => void;
}) {
  const [gestureId, setGestureId] = useState<string>("");
  const [actionId, setActionId] = useState<string>("");
  const [deviceIds, setDeviceIds] = useState<number[]>([]);

  const [newGesture, setNewGesture] = useState({ gesture_name: "", pose: "", motion: "" });
  const [newAction, setNewAction] = useState({ action_code: "", description: "" });
  const [addingGesture, setAddingGesture] = useState(false);
  const [addingAction, setAddingAction] = useState(false);

  const createGesture = useMutation({ mutationFn: () => api<Gesture>(endpoints.gestures, { method: "POST", body: newGesture }) });
  const createAction = useMutation({ mutationFn: () => api<Action>(endpoints.actions, { method: "POST", body: newAction }) });
  const linkGA = useMutation({ mutationFn: (b: { gesture_id: number; action_id: number }) => api(endpoints.gestureActionMap, { method: "POST", body: b }) });
  const linkAD = useMutation({ mutationFn: (b: { action_id: number; device_id: number }) => api(endpoints.actionDeviceMap, { method: "POST", body: b }) });

  const submitting = createGesture.isPending || createAction.isPending || linkGA.isPending || linkAD.isPending;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      let gId = gestureId ? Number(gestureId) : 0;
      if (addingGesture) {
        if (!newGesture.pose || !newGesture.motion) return toast.error("Pose and motion are required");
        const g = await createGesture.mutateAsync();
        gId = g.id;
      }
      let aId = actionId ? Number(actionId) : 0;
      if (addingAction) {
        if (!newAction.action_code) return toast.error("Action code is required");
        const a = await createAction.mutateAsync();
        aId = a.id;
      }
      if (!gId || !aId) return toast.error("Pick a gesture and an action");
      await linkGA.mutateAsync({ gesture_id: gId, action_id: aId });
      for (const did of deviceIds) {
        await linkAD.mutateAsync({ action_id: aId, device_id: did });
      }
      toast.success("Mapping created");
      onCreated();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-2xl md:max-w-lg md:mx-auto">
      <SheetHeader><SheetTitle>New gesture → action → device</SheetTitle></SheetHeader>
      <form onSubmit={submit} className="mt-4 space-y-6 px-4 pb-4 md:px-0">
        {/* Gesture */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>1. Gesture</Label>
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setAddingGesture((v) => !v)}>
              {addingGesture ? "Pick existing" : "+ New gesture"}
            </button>
          </div>
          {addingGesture ? (
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Pose (e.g. Fist)" value={newGesture.pose} onChange={(e) => setNewGesture({ ...newGesture, pose: e.target.value })} />
              <Input placeholder="Motion (e.g. SwipeUp)" value={newGesture.motion} onChange={(e) => setNewGesture({ ...newGesture, motion: e.target.value })} />
              <Input placeholder="Optional name" className="col-span-2" value={newGesture.gesture_name} onChange={(e) => setNewGesture({ ...newGesture, gesture_name: e.target.value })} />
            </div>
          ) : (
            <Select value={gestureId} onValueChange={setGestureId}>
              <SelectTrigger><SelectValue placeholder="Select a gesture" /></SelectTrigger>
              <SelectContent>
                {gestures.map((g) => (
                  <SelectItem key={g.id} value={String(g.id)}>{g.pose} + {g.motion}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </section>

        {/* Action */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>2. Action</Label>
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setAddingAction((v) => !v)}>
              {addingAction ? "Pick existing" : "+ New action"}
            </button>
          </div>
          {addingAction ? (
            <div className="space-y-2">
              <Input placeholder="Action code (e.g. lamp_on)" className="mono" value={newAction.action_code} onChange={(e) => setNewAction({ ...newAction, action_code: e.target.value })} />
              <Input placeholder="Description" value={newAction.description} onChange={(e) => setNewAction({ ...newAction, description: e.target.value })} />
            </div>
          ) : (
            <Select value={actionId} onValueChange={setActionId}>
              <SelectTrigger><SelectValue placeholder="Select an action" /></SelectTrigger>
              <SelectContent>
                {actions.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>{a.action_code}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </section>

        {/* Devices */}
        <section className="space-y-2">
          <Label>3. Target devices</Label>
          <div className="max-h-48 space-y-1.5 overflow-auto rounded-md border border-border p-2">
            {devices.length === 0 ? (
              <p className="p-2 text-xs text-muted-foreground">No devices. Add one on the Devices page first.</p>
            ) : devices.map((d) => (
              <label key={d.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-muted">
                <Checkbox
                  checked={deviceIds.includes(d.id)}
                  onCheckedChange={(c) => setDeviceIds((prev) => c ? [...prev, d.id] : prev.filter((x) => x !== d.id))}
                />
                <span className="text-sm">{d.name ?? d.device_id}</span>
                <span className="mono ml-auto text-[11px] text-muted-foreground">{d.device_id}</span>
              </label>
            ))}
          </div>
        </section>

        <SheetFooter className="flex-row justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create mapping"}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  );
}

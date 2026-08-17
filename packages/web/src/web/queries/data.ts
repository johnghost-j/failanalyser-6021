import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";

// ---------- Programs ----------
export function usePrograms() {
  return useQuery(orpc.programs.list.queryOptions());
}
export function useProgram(id: string) {
  return useQuery(orpc.programs.get.queryOptions({ input: { id }, staleTime: 30_000 }));
}
export function useCreateProgram() {
  const qc = useQueryClient();
  return useMutation(
    orpc.programs.create.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.programs.key() }),
    }),
  );
}
export function useUpdateProgram() {
  const qc = useQueryClient();
  return useMutation(
    orpc.programs.update.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.programs.key() }),
    }),
  );
}
export function useDeleteProgram() {
  const qc = useQueryClient();
  return useMutation(
    orpc.programs.remove.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.programs.key() }),
    }),
  );
}

// ---------- Scans ----------
export function useScans(programId?: string) {
  return useQuery(orpc.scans.list.queryOptions({ input: { programId } }));
}
export function useScan(id: string) {
  return useQuery(orpc.scans.get.queryOptions({ input: { id }, staleTime: 5_000 }));
}
export function useCreateScan() {
  const qc = useQueryClient();
  return useMutation(
    orpc.scans.create.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.scans.key() }),
    }),
  );
}

// ---------- Findings ----------
export function useFindings(filter: { programId?: string; scanId?: string } = {}) {
  return useQuery(orpc.findings.list.queryOptions({ input: filter }));
}
export function useUpdateFindingStatus() {
  const qc = useQueryClient();
  return useMutation(
    orpc.findings.updateStatus.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.findings.key() }),
    }),
  );
}
export function useDeleteFinding() {
  const qc = useQueryClient();
  return useMutation(
    orpc.findings.remove.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.findings.key() }),
    }),
  );
}

// ---------- Reports ----------
export function useReports() {
  return useQuery(orpc.reports.list.queryOptions());
}
export function useReport(id: string) {
  return useQuery(orpc.reports.get.queryOptions({ input: { id }, staleTime: 10_000 }));
}
export function useReportsForFinding(findingId: string) {
  return useQuery(orpc.reports.getForFinding.queryOptions({ input: { findingId }, staleTime: 10_000 }));
}
export function useUpdateReport() {
  const qc = useQueryClient();
  return useMutation(
    orpc.reports.update.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.reports.key() }),
    }),
  );
}

// ---------- Settings ----------
export function useSettings() {
  return useQuery(orpc.settings.get.queryOptions({ staleTime: 30_000 }));
}
export function useSetReplicateKey() {
  const qc = useQueryClient();
  return useMutation(
    orpc.settings.setReplicateKey.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.settings.key() }),
    }),
  );
}
export function useClearReplicateKey() {
  const qc = useQueryClient();
  return useMutation(
    orpc.settings.clearReplicateKey.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.settings.key() }),
    }),
  );
}
export function useSetModelProvider() {
  const qc = useQueryClient();
  return useMutation(
    orpc.settings.setModelProvider.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.settings.key() }),
    }),
  );
}

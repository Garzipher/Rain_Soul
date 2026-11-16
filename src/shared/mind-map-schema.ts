import { z } from 'zod';
const id = z.uuid();
const title = z.string().trim().min(1, '标题不能为空');
const point = z.object({ x: z.number().finite(), y: z.number().finite() }).strict();
export const mindMapNodeSchema = z.object({ id, scopeId: id, parentId: id.nullable(), title, note: z.string(), referenceEntryId: id.nullable(), readOnly: z.boolean(), deletedAt: z.iso.datetime().nullable() }).strict();
export const mindMapEdgeSchema = z.object({ id, scopeId: id, sourceId: id, targetId: id, label: z.string(), controlPoints: z.array(point).max(20), deletedAt: z.iso.datetime().nullable() }).strict();
export const mindMapActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('createNode'), scopeId: id, parentId: id.nullable(), title }).strict(),
  z.object({ type: z.literal('renameNode'), id, title }).strict(),
  z.object({ type: z.literal('updateNodeNote'), id, note: z.string() }).strict(),
  z.object({ type: z.literal('moveNode'), id, parentId: id.nullable() }).strict(),
  z.object({ type: z.literal('setNodeLayout'), nodeId: id, x: z.number().finite(), y: z.number().finite(), collapsed: z.boolean() }).strict(),
  z.object({ type: z.literal('setViewport'), x: z.number().finite(), y: z.number().finite(), zoom: z.number().finite().min(0.1).max(4) }).strict(),
  z.object({ type: z.literal('createEdge'), scopeId: id, sourceId: id, targetId: id, label: z.string(), controlPoints: z.array(point).max(20) }).strict(),
  z.object({ type: z.literal('updateEdge'), id, label: z.string(), controlPoints: z.array(point).max(20) }).strict(),
  z.object({ type: z.literal('deleteEdge'), id }).strict(),
  z.object({ type: z.literal('deleteNode'), id }).strict(),
]);

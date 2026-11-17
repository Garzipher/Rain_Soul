import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import type { GlobalTopicMapAction, GlobalTopicMapState } from '../../shared/global-knowledge';
import { validateParentMove } from '../../shared/mind-map-graph';
import { fail } from './records';

const scope = (db: Database.Database) => (db.prepare('SELECT library_id FROM global_meta WHERE id=1').get() as { library_id: string }).library_id;
export function readTopicMap(db: Database.Database): GlobalTopicMapState {
  const scopeId = scope(db);
  const nodes = db.prepare('SELECT id,parent_id AS parentId,title,note,sort_order AS sortOrder,deleted_at AS deletedAt FROM global_mind_map_node ORDER BY sort_order,id').all() as Array<{ id: string; parentId: string | null; title: string; note: string; sortOrder: number; deletedAt: string | null }>;
  const edges = db.prepare('SELECT id,source_id AS sourceId,target_id AS targetId,label,control_points_json AS controlPointsJson,deleted_at AS deletedAt FROM global_mind_map_edge ORDER BY rowid').all() as Array<{ id: string; sourceId: string; targetId: string; label: string; controlPointsJson: string; deletedAt: string | null }>;
  const layouts = db.prepare('SELECT node_id AS nodeId,x,y,collapsed FROM global_mind_map_layout').all() as Array<{ nodeId: string; x: number; y: number; collapsed: number }>;
  const viewport = db.prepare('SELECT x,y,zoom FROM global_mind_map_viewport WHERE id=1').get() as { x: number; y: number; zoom: number } | undefined;
  return { scopeId, nodes: nodes.map(node => ({ ...node, scopeId, referenceEntryId: null, readOnly: false })), edges: edges.map(edge => ({ id: edge.id, scopeId, sourceId: edge.sourceId, targetId: edge.targetId, label: edge.label, controlPoints: JSON.parse(edge.controlPointsJson), deletedAt: edge.deletedAt })), layouts: layouts.map(layout => ({ ...layout, collapsed: !!layout.collapsed })), viewport: viewport ?? { x: 0, y: 0, zoom: 1 } };
}
const activeNodes = (db: Database.Database) => readTopicMap(db).nodes.filter(node => !node.deletedAt);
const nextOrder = (db: Database.Database, parentId: string | null) => (db.prepare('SELECT COALESCE(MAX(sort_order),-1)+1 AS value FROM global_mind_map_node WHERE parent_id IS ?').get(parentId) as { value: number }).value;
export function applyTopicMapAction(db: Database.Database, action: GlobalTopicMapAction): void {
  const nodes = activeNodes(db), node = (id: string) => nodes.find(item => item.id === id) ?? fail('主题节点不存在。', 'NOT_FOUND');
  switch (action.type) {
    case 'createNode': if (action.parentId) node(action.parentId); db.prepare('INSERT INTO global_mind_map_node VALUES(?,?,?,?,?,NULL)').run(randomUUID(), action.parentId, action.title, '', nextOrder(db, action.parentId)); break;
    case 'renameNode': node(action.id); db.prepare('UPDATE global_mind_map_node SET title=? WHERE id=? AND deleted_at IS NULL').run(action.title, action.id); break;
    case 'updateNodeNote': node(action.id); db.prepare('UPDATE global_mind_map_node SET note=? WHERE id=? AND deleted_at IS NULL').run(action.note, action.id); break;
    case 'moveNode': try { validateParentMove(nodes, action.id, action.parentId); } catch { fail('主题层级不能形成循环。'); } db.prepare('UPDATE global_mind_map_node SET parent_id=?,sort_order=? WHERE id=? AND deleted_at IS NULL').run(action.parentId, nextOrder(db, action.parentId), action.id); break;
    case 'setNodeLayout': node(action.nodeId); db.prepare('INSERT INTO global_mind_map_layout VALUES(?,?,?,?) ON CONFLICT(node_id) DO UPDATE SET x=excluded.x,y=excluded.y,collapsed=excluded.collapsed').run(action.nodeId, action.x, action.y, action.collapsed ? 1 : 0); break;
    case 'setViewport': db.prepare('INSERT INTO global_mind_map_viewport VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET x=excluded.x,y=excluded.y,zoom=excluded.zoom').run(action.x, action.y, action.zoom); break;
    case 'createEdge': if (action.sourceId === action.targetId || !nodes.some(item => item.id === action.sourceId) || !nodes.some(item => item.id === action.targetId)) fail('主题关联节点无效。'); db.prepare('INSERT INTO global_mind_map_edge VALUES(?,?,?,?,?,NULL)').run(randomUUID(), action.sourceId, action.targetId, action.label, JSON.stringify(action.controlPoints)); break;
    case 'updateEdge': { const result = db.prepare('UPDATE global_mind_map_edge SET label=?,control_points_json=? WHERE id=? AND deleted_at IS NULL').run(action.label, JSON.stringify(action.controlPoints), action.id); if (!result.changes) fail('主题关联不存在。', 'NOT_FOUND'); break; }
    case 'deleteEdge': { const result = db.prepare('UPDATE global_mind_map_edge SET deleted_at=? WHERE id=? AND deleted_at IS NULL').run(new Date().toISOString(), action.id); if (!result.changes) fail('主题关联不存在。', 'NOT_FOUND'); break; }
    case 'deleteNode': {
      node(action.id); const ids = new Set([action.id]), queue = [action.id];
      for (let index = 0; index < queue.length; index++) for (const item of nodes) if (item.parentId === queue[index] && !ids.has(item.id)) { ids.add(item.id); queue.push(item.id); }
      const timestamp = new Date().toISOString(); const delNode = db.prepare('UPDATE global_mind_map_node SET deleted_at=? WHERE id=?'); const delEdge = db.prepare('UPDATE global_mind_map_edge SET deleted_at=? WHERE deleted_at IS NULL AND (source_id=? OR target_id=?)');
      for (const id of ids) { delNode.run(timestamp, id); delEdge.run(timestamp, id, id); }
      break;
    }
  }
}

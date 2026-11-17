import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import type { MindMapEdge, MindMapNode, MindMapViewport } from '../../shared/mind-map';
import { validateParentMove } from '../../shared/mind-map-graph';
import type { AssetAction } from '../../shared/assets';
import { RepositoryError } from './errors';

export const mindMapSchema = `
CREATE TABLE IF NOT EXISTS mind_map_node (id TEXT PRIMARY KEY, scope_id TEXT NOT NULL, parent_id TEXT REFERENCES mind_map_node(id), title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', reference_entry_id TEXT, read_only INTEGER NOT NULL DEFAULT 0 CHECK(read_only IN (0,1)), sort_order INTEGER NOT NULL, deleted_at TEXT);
CREATE TABLE IF NOT EXISTS mind_map_edge (id TEXT PRIMARY KEY, scope_id TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES mind_map_node(id), target_id TEXT NOT NULL REFERENCES mind_map_node(id), label TEXT NOT NULL, control_points_json TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE IF NOT EXISTS mind_map_layout (node_id TEXT PRIMARY KEY REFERENCES mind_map_node(id), x REAL NOT NULL, y REAL NOT NULL, collapsed INTEGER NOT NULL CHECK(collapsed IN (0,1)));
CREATE TABLE IF NOT EXISTS mind_map_viewport (scope_id TEXT PRIMARY KEY, x REAL NOT NULL, y REAL NOT NULL, zoom REAL NOT NULL CHECK(zoom >= 0.1 AND zoom <= 4));
CREATE INDEX IF NOT EXISTS mind_map_node_scope ON mind_map_node(scope_id,parent_id,sort_order);
CREATE INDEX IF NOT EXISTS mind_map_edge_scope ON mind_map_edge(scope_id);
`;

type NodeRow = Omit<MindMapNode, 'readOnly' | 'deletedAt'> & { readOnly: number; deletedAt: string | null; sortOrder: number };

export function initializeMindMapSchema(db: Database.Database, scopeId: string) {
  db.exec(mindMapSchema);
  db.prepare('INSERT OR IGNORE INTO mind_map_viewport(scope_id,x,y,zoom) VALUES(?,?,?,?)').run(scopeId, 0, 0, 1);
}

function rows(db: Database.Database, scopeId: string) {
  const nodes = db.prepare('SELECT id,scope_id AS scopeId,parent_id AS parentId,title,note,reference_entry_id AS referenceEntryId,read_only AS readOnly,deleted_at AS deletedAt,sort_order AS sortOrder FROM mind_map_node WHERE scope_id=? ORDER BY sort_order,id').all(scopeId) as NodeRow[];
  const edges = db.prepare('SELECT id,scope_id AS scopeId,source_id AS sourceId,target_id AS targetId,label,control_points_json AS controlPointsJson,deleted_at AS deletedAt FROM mind_map_edge WHERE scope_id=? ORDER BY rowid').all(scopeId) as Array<Omit<MindMapEdge, 'controlPoints'> & { controlPointsJson: string }>;
  const layouts = db.prepare('SELECT node_id AS nodeId,x,y,collapsed FROM mind_map_layout WHERE node_id IN (SELECT id FROM mind_map_node WHERE scope_id=?)').all(scopeId) as Array<{ nodeId: string; x: number; y: number; collapsed: number }>;
  const viewport = db.prepare('SELECT x,y,zoom FROM mind_map_viewport WHERE scope_id=?').get(scopeId) as MindMapViewport;
  return {
    nodes: nodes.map(node => ({ ...node, readOnly: !!node.readOnly })),
    edges: edges.map(edge => ({ ...edge, controlPoints: JSON.parse(edge.controlPointsJson) as MindMapEdge['controlPoints'] })),
    layouts: layouts.map(layout => ({ ...layout, collapsed: !!layout.collapsed })),
    viewport: viewport ?? { x: 0, y: 0, zoom: 1 },
  };
}

function nextOrder(db: Database.Database, scopeId: string, parentId: string | null) {
  return (db.prepare('SELECT COALESCE(MAX(sort_order),-1)+1 AS value FROM mind_map_node WHERE scope_id=? AND parent_id IS ?').get(scopeId, parentId) as { value: number }).value;
}

export function readMindMap(db: Database.Database, scopeId: string) {
  const hasTables = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='mind_map_node'").get();
  const stored = hasTables ? rows(db, scopeId) : { nodes: [], edges: [], layouts: [], viewport: { x: 0, y: 0, zoom: 1 } };
  const outlines = db.prepare('SELECT id,parent_id AS parentId,title,summary,sort_order AS sortOrder,deleted_at AS deletedAt FROM outline_node ORDER BY sort_order,id').all() as { id: string; parentId: string | null; title: string; summary: string; sortOrder: number; deletedAt: string | null }[];
  const outlineIds = new Set(outlines.map(node => node.id));
  const projections = outlines.map(node => ({ id: node.id, scopeId, parentId: node.parentId, title: node.title, note: node.summary, referenceEntryId: null, readOnly: true, deletedAt: node.deletedAt }));
  return { ...stored, nodes: [...projections, ...stored.nodes.filter(node => !outlineIds.has(node.id))] };
}

export function applyMindMapAsset(db: Database.Database, action: AssetAction, scopeId: string): boolean {
  if (!['createMindMapNode', 'renameMindMapNode', 'updateMindMapNote', 'moveMindMapNode', 'setMindMapLayout', 'setMindMapViewport', 'createMindMapEdge', 'updateMindMapEdge', 'deleteMindMapEdge', 'deleteMindMapNode'].includes(action.type)) return false;
  initializeMindMapSchema(db, scopeId);
  const current = rows(db, scopeId);
  switch (action.type) {
    case 'createMindMapNode': {
      if (action.parentId !== null && !current.nodes.some(node => node.id === action.parentId && !node.deletedAt)) throw new RepositoryError('NOT_FOUND', '导图父节点不存在。');
      const id = randomUUID(); db.prepare('INSERT INTO mind_map_node(id,scope_id,parent_id,title,note,reference_entry_id,read_only,sort_order,deleted_at) VALUES(?,?,?,?,?,?,?,?,NULL)').run(id, scopeId, action.parentId, action.title, '', null, 0, nextOrder(db, scopeId, action.parentId)); return true;
    }
    case 'renameMindMapNode':
    case 'updateMindMapNote': {
      const outline = db.prepare('SELECT 1 FROM outline_node WHERE id=? AND deleted_at IS NULL').get(action.id);
      const column = action.type === 'renameMindMapNode' ? 'title' : 'summary';
      const value = action.type === 'renameMindMapNode' ? action.title : action.note;
      const result = outline
        ? db.prepare(`UPDATE outline_node SET ${column}=? WHERE id=? AND deleted_at IS NULL`).run(value, action.id)
        : db.prepare(`UPDATE mind_map_node SET ${column === 'summary' ? 'note' : column}=? WHERE id=? AND scope_id=? AND deleted_at IS NULL AND read_only=0`).run(value, action.id, scopeId);
      if (!result.changes) throw new RepositoryError('NOT_FOUND', '导图节点不存在、已删除或不可编辑。');
      return true;
    }
    case 'moveMindMapNode': {
      validateParentMove(current.nodes.filter(node => !node.deletedAt), action.id, action.parentId);
      db.prepare('UPDATE mind_map_node SET parent_id=?,sort_order=? WHERE id=? AND scope_id=? AND deleted_at IS NULL').run(action.parentId, nextOrder(db, scopeId, action.parentId), action.id, scopeId); return true;
    }
    case 'setMindMapLayout': db.prepare('INSERT INTO mind_map_layout(node_id,x,y,collapsed) VALUES(?,?,?,?) ON CONFLICT(node_id) DO UPDATE SET x=excluded.x,y=excluded.y,collapsed=excluded.collapsed').run(action.nodeId, action.x, action.y, action.collapsed ? 1 : 0); return true;
    case 'setMindMapViewport': db.prepare('INSERT INTO mind_map_viewport(scope_id,x,y,zoom) VALUES(?,?,?,?) ON CONFLICT(scope_id) DO UPDATE SET x=excluded.x,y=excluded.y,zoom=excluded.zoom').run(scopeId, action.x, action.y, action.zoom); return true;
    case 'createMindMapEdge': {
      if (action.sourceId === action.targetId || !current.nodes.some(node => node.id === action.sourceId && !node.deletedAt) || !current.nodes.some(node => node.id === action.targetId && !node.deletedAt)) throw new RepositoryError('INVALID_INPUT', '导图关联节点无效。');
      db.prepare('INSERT INTO mind_map_edge(id,scope_id,source_id,target_id,label,control_points_json,deleted_at) VALUES(?,?,?,?,?,?,NULL)').run(randomUUID(), scopeId, action.sourceId, action.targetId, action.label, JSON.stringify(action.controlPoints)); return true;
    }
    case 'deleteMindMapNode': {
      const root = current.nodes.find(node => node.id === action.id && !node.deletedAt && !node.readOnly);
      if (!root) throw new RepositoryError('NOT_FOUND', '导图节点不存在、已删除或不可编辑。');
      const ids = new Set([root.id]);
      const queue = [root.id];
      for (let index = 0; index < queue.length; index++) for (const node of current.nodes) {
        if (!node.deletedAt && node.parentId === queue[index] && !ids.has(node.id)) {
          if (node.readOnly) throw new RepositoryError('INVALID_INPUT', '子树包含不可删除的节点。');
          ids.add(node.id); queue.push(node.id);
        }
      }
      const timestamp = new Date().toISOString();
      const deleteNode = db.prepare('UPDATE mind_map_node SET deleted_at=? WHERE id=? AND scope_id=?');
      const deleteEdges = db.prepare('UPDATE mind_map_edge SET deleted_at=? WHERE scope_id=? AND deleted_at IS NULL AND (source_id=? OR target_id=?)');
      for (const id of ids) { deleteNode.run(timestamp, id, scopeId); deleteEdges.run(timestamp, scopeId, id, id); }
      return true;
    }
    case 'updateMindMapEdge':
    case 'deleteMindMapEdge': {
      const result = action.type === 'updateMindMapEdge'
        ? db.prepare('UPDATE mind_map_edge SET label=?,control_points_json=? WHERE id=? AND scope_id=? AND deleted_at IS NULL').run(action.label, JSON.stringify(action.controlPoints), action.id, scopeId)
        : db.prepare('UPDATE mind_map_edge SET deleted_at=? WHERE id=? AND scope_id=? AND deleted_at IS NULL').run(new Date().toISOString(), action.id, scopeId);
      if (!result.changes) throw new RepositoryError('NOT_FOUND', '导图对象不存在、已删除或不可编辑。');
      return true;
    }
    default: return false;
  }
}

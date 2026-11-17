import { useState, type ReactNode } from 'react';
import type { AssetAction, AssetState } from '../../shared/assets';
import { MindMapCanvas } from './mind-map-canvas';

/** 课程笔记使用作品自己的导图数据，不修改内置教材。 */
export function LearningMindMap({ state, busy, onAction, onDirtyChange }: { state: NonNullable<AssetState['mindMap']>; busy: boolean; onAction: (action: AssetAction) => Promise<boolean>; onDirtyChange?: (dirty: boolean) => void }) {
  const [view, setView] = useState<'tree' | 'map'>('tree');
  const [parentId, setParentId] = useState(''), [title, setTitle] = useState(''), [dirty, setDirty] = useState(false), [selectedId, setSelectedId] = useState('');
  const [noteDraft, setNoteDraft] = useState<string | null>(null), [error, setError] = useState('');
  const nodes = state.nodes.filter(node => !node.deletedAt);
  const selected = nodes.find(node => node.id === selectedId) ?? nodes[0];
  function tree(parent: string | null): ReactNode {
    return nodes.filter(node => node.parentId === parent).map(node => <li key={node.id}><button type="button" disabled={noteDraft !== null || busy} onClick={() => setSelectedId(node.id)}>{node.title}</button>{nodes.some(child => child.parentId === node.id) && <ul>{tree(node.id)}</ul>}</li>);
  }
  return <section className="assets-workspace" aria-label="学习笔记导图">
    <aside className="assets-tree"><h2>学习笔记</h2><div className="asset-buttons"><button className="secondary" disabled={busy || dirty || noteDraft !== null || !!title.trim()} onClick={() => setView('tree')}>目录视图</button><button className="secondary" disabled={busy || dirty || noteDraft !== null || !!title.trim()} onClick={() => setView('map')}>导图视图</button></div>
      <label>上级学习节点<select aria-label="上级学习节点" value={parentId} disabled={busy || dirty || noteDraft !== null} onChange={event => setParentId(event.target.value)}><option value="">根节点</option>{nodes.map(node => <option key={node.id} value={node.id}>{node.title}</option>)}</select></label>
      <label>学习节点名称<input aria-label="学习节点名称" value={title} disabled={busy || dirty || noteDraft !== null} onChange={event => { setTitle(event.target.value); onDirtyChange?.(!!event.target.value.trim()); }} /></label>
      <button disabled={busy || dirty || noteDraft !== null || !title.trim()} onClick={() => { void onAction({ type: 'createMindMapNode', parentId: parentId || null, title: title.trim() }).then(ok => { if (ok) { setTitle(''); onDirtyChange?.(false); } }); }}>新增学习节点</button>
      {view === 'tree' && <ul>{tree(null)}</ul>}
    </aside><div className="assets-detail">{view === 'map' ? <MindMapCanvas state={{ ...state, nodes }} busy={busy} onAction={onAction} initialSelectedId={selected?.id} onSelectNode={setSelectedId} onDirtyChange={value => { setDirty(value); onDirtyChange?.(value || !!title.trim()); }} /> : selected ? <section aria-label="学习节点内容"><h3>{selected.title}</h3>{selected.readOnly ? <p>教材内容请在正文中阅读。</p> : <><label>学习笔记内容<textarea aria-label="学习笔记内容" disabled={busy || !!title.trim()} value={noteDraft ?? selected.note} onChange={event => { setNoteDraft(event.target.value); onDirtyChange?.(true); }} /></label><button disabled={busy || noteDraft === null} onClick={() => { const note = noteDraft; if (note === null) return; setError(''); void onAction({ type: 'updateMindMapNote', id: selected.id, note }).then(ok => { if (ok) { setNoteDraft(null); onDirtyChange?.(false); } else setError('保存失败，笔记已保留。'); }).catch(() => setError('保存失败，笔记已保留。')); }}>保存学习笔记</button><button disabled={busy || noteDraft === null} onClick={() => { setNoteDraft(null); setError(''); onDirtyChange?.(false); }}>放弃笔记</button>{error && <p role="alert">{error}</p>}</>}</section> : <p>新增学习节点后，可在导图视图中编辑笔记及关联。</p>}</div>
  </section>;
}

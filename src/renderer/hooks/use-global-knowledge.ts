import { useCallback, useEffect, useRef, useState } from 'react';
import type { DesktopApi } from '../../shared/contracts';
import type { GlobalKnowledgeAction, GlobalKnowledgeEntry, GlobalKnowledgeMutation, GlobalKnowledgePage, GlobalKnowledgeQuery, GlobalTopicMapAction, GlobalTopicMapMutation, GlobalTopicMapState } from '../../shared/global-knowledge';
import { isDefiniteRejection } from '../../shared/operation-errors';

/** 全局库单独加载和重试；其故障不锁住作品编辑器。 */
export function useGlobalKnowledge(api: DesktopApi) {
  const [page, setPage] = useState<GlobalKnowledgePage | null>(null);
  const [query, setQuery] = useState<GlobalKnowledgeQuery>({ limit: 20 });
  const [loading, setLoading] = useState(false), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [epoch, refresh] = useState(0);
  const [topicMap, setTopicMap] = useState<(GlobalTopicMapState & { revision: number }) | null>(null);
  const [topicLoading, setTopicLoading] = useState(false), [topicBusy, setTopicBusy] = useState(false), [topicError, setTopicError] = useState(''), [topicEpoch, refreshTopic] = useState(0);
  const pending = useRef<GlobalKnowledgeMutation | null>(null), lock = useRef(false);
  const topicPending = useRef<GlobalTopicMapMutation | null>(null);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    const timer = setTimeout(() => {
      if (!api.readGlobalKnowledge) { setError('当前版本未提供全局知识库接口。'); setLoading(false); return; }
      void api.readGlobalKnowledge(query).then(value => { if (active) setPage(value); })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : '全局知识库暂不可用。'); })
        .finally(() => { if (active) setLoading(false); });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [api, query, epoch]);
  useEffect(() => {
    let active = true;
    setTopicLoading(true); setTopicError('');
    if (!api.readGlobalTopicMap) { setTopicError('当前版本未提供全局主题导图接口。'); setTopicLoading(false); return; }
    void api.readGlobalTopicMap().then(value => { if (active) setTopicMap(value); })
      .catch(reason => { if (active) setTopicError(reason instanceof Error ? reason.message : '全局主题导图暂不可用。'); })
      .finally(() => { if (active) setTopicLoading(false); });
    return () => { active = false; };
  }, [api, topicEpoch]);
  const accept = useCallback((value: GlobalKnowledgePage) => { setPage(value); refresh(count => count + 1); }, []);
  const mutate = useCallback(async (action: GlobalKnowledgeAction): Promise<boolean> => {
    if (lock.current || topicPending.current || !page || !api.manageGlobalKnowledge) return false;
    if (pending.current && JSON.stringify(pending.current.action) !== JSON.stringify(action)) { setError('前一项保存结果尚未核实，请先重试原操作。'); return false; }
    const request = pending.current ?? { action, operationId: crypto.randomUUID(), expectedRevision: page.revision };
    lock.current = true; setBusy(true); setError('');
    try { pending.current = request; accept(await api.manageGlobalKnowledge(request)); pending.current = null; refreshTopic(value => value + 1); return true; }
    catch (reason) { if (isDefiniteRejection(reason)) pending.current = null; setError(reason instanceof Error ? reason.message : '保存结果待核实，请重试原操作。'); return false; }
    finally { lock.current = false; setBusy(false); }
  }, [api, page, accept]);
  const topicAction = useCallback(async (action: GlobalTopicMapAction): Promise<boolean> => {
    if (!topicMap || !api.manageGlobalTopicMap || lock.current || pending.current) return false;
    if (topicPending.current && JSON.stringify(topicPending.current.action) !== JSON.stringify(action)) { setTopicError('前一项保存结果尚未核实，请先重试原操作。'); return false; }
    const request = topicPending.current ?? { operationId: crypto.randomUUID(), expectedRevision: topicMap.revision, action };
    lock.current = true; setTopicBusy(true); setTopicError('');
    try { topicPending.current = request; setTopicMap(await api.manageGlobalTopicMap(request)); topicPending.current = null; refresh(value => value + 1); return true; }
    catch (reason) { if (isDefiniteRejection(reason)) topicPending.current = null; setTopicError(reason instanceof Error ? reason.message : '保存结果待核实，请重试原操作。'); return false; }
    finally { lock.current = false; setTopicBusy(false); }
  }, [api, topicMap]);
  return { page, query, setQuery, loading, busy, error, mutate, accept, hasPending: () => !!pending.current || !!topicPending.current || lock.current, refresh: () => refresh(value => value + 1), topicMap, topicLoading, topicBusy, topicError, topicAction, refreshTopic: () => refreshTopic(value => value + 1) };
}

/** 灰字读取完整的已审核库，不把当前分页或搜索结果误当成全部知识。 */
export function useGlobalCompletionEntries(api: DesktopApi, revision: number | undefined) {
  const [entries, setEntries] = useState<GlobalKnowledgeEntry[]>([]);
  useEffect(() => {
    let active = true;
    async function read() {
      if (!api.readGlobalKnowledge) return;
      const result: GlobalKnowledgeEntry[] = [];
      let offset = 0, expected: number | undefined;
      for (;;) {
        const page = await api.readGlobalKnowledge({ offset, limit: 100 });
        expected ??= page.revision;
        if (page.revision !== expected) throw new Error('全局知识已变化，等待下一次刷新。');
        result.push(...page.entries);
        offset += page.entries.length;
        if (offset >= page.total) break;
        if (!page.entries.length) throw new Error('全局知识分页不完整。');
      }
      if (active) setEntries(result);
    }
    void read().catch(() => { if (active) setEntries([]); });
    return () => { active = false; };
  }, [api, revision]);
  return entries;
}

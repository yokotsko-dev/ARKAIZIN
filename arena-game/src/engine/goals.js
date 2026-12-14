// Configurable daily, weekly, monthly and one-time challenge goals.
export function goalPeriodKey(period, now = Date.now()) {
  const d = new Date(now), day = d.toISOString().slice(0,10), month = d.toISOString().slice(0,7);
  if (period === 'daily') return `daily:${day}`;
  if (period === 'weekly') { const x = new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())); x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7)); const yearStart = new Date(Date.UTC(x.getUTCFullYear(),0,1)); const week = Math.ceil((((x-yearStart)/86400000)+1)/7); return `weekly:${x.getUTCFullYear()}-W${String(week).padStart(2,'0')}`; }
  if (period === 'monthly') return `monthly:${month}`;
  return 'optional:all';
}
export function recordGoalEvent(save, event, amount = 1, now = Date.now(), definitions = []) {
  const goalsState = structuredClone(save.goalsState ?? {});
  for (const goal of definitions) if (goal.event === event) {
    const key = goalPeriodKey(goal.period, now), state = goalsState[key] ?? { progress: {}, claimed: [] };
    state.progress[goal.id] = Math.min(goal.target, (state.progress[goal.id] ?? 0) + amount);
    goalsState[key] = state;
  }
  return { ...save, goalsState };
}
export function goalStatus(save, definitions = [], now = Date.now()) {
  return definitions.map(goal => {
    const key=goalPeriodKey(goal.period,now),state=save.goalsState?.[key]??{progress:{},claimed:[]},progress=Math.min(goal.target,state.progress?.[goal.id]??0),claimed=(state.claimed??[]).includes(goal.id);
    return {...goal,progress,claimed,ready:progress>=goal.target&&!claimed,periodKey:key};
  });
}
export function claimGoal(save, goalId, definitions = [], now = Date.now()) {
  const goal=definitions.find(x=>x.id===goalId);if(!goal)throw new Error('Unknown goal.');
  const status=goalStatus(save,[goal],now)[0];if(status.claimed)throw new Error('Goal already claimed for this period.');if(!status.ready)throw new Error('Goal is not completed yet.');
  const state=structuredClone(save.goalsState??{}),entry=state[status.periodKey]??{progress:{},claimed:[]};entry.claimed=[...(entry.claimed??[]),goal.id];state[status.periodKey]=entry;
  const r=goal.reward??{};
  return {...save,goalsState:state,tickets:(save.tickets??0)+(r.tickets??0),goldKeys:(save.goldKeys??0)+(r.goldKeys??0),shards:(save.shards??0)+(r.shards??0),arenaCoins:(save.arenaCoins??0)+(r.arenaCoins??0),gateSeals:(save.gateSeals??0)+(r.gateSeals??0)};
}

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = {
  persons: [{ id: 'person-1', projectId: 'project-1', canonicalDistinctId: 'user-1', identifiers: ['user-1', 'device-7'], properties: { email: 'a@x.test', phone: '123' }, optedOut: false }],
  personAliases: [{ id: 'alias-1', projectId: 'project-1', alias: 'device-7', canonicalDistinctId: 'user-1', createdAt: '2026-01-01' }, { id: 'other', projectId: 'project-1', alias: 'other-user', canonicalDistinctId: 'other-user', createdAt: '2026-01-01' }],
  events: [
    { id: 'event-main', projectId: 'project-1', distinctId: 'user-1', properties: { email: 'a@x.test', phone: '123', value: 1 } },
    { id: 'event-alias', projectId: 'project-1', distinctId: 'device-7', properties: { email: 'a@x.test', phone: '123' } },
    { id: 'event-other', projectId: 'project-1', distinctId: 'other-user', properties: { email: 'b@x.test' } },
  ],
  eventsRaw: [
    { id: 'raw-alias', projectId: 'project-1', payload: { distinct_id: 'device-7', user_id: 'device-7', $set: { email: 'a@x.test' } } },
    { id: 'raw-other', projectId: 'project-1', payload: { distinct_id: 'other-user', $set: { email: 'b@x.test' } } },
  ],
  audits: [],
};

const data = structuredClone(fixture);
const mod = await loadTypeScript('lib/server/privacy.ts', {
  root,
  aliasRoot: root,
  stubs: {
    '@/lib/server/ids': { id: () => 'audit-1' },
    '@/lib/server/clock': { nowIso: () => '2026-09-21T00:00:00.000Z' },
    '@/lib/server/store': {
      mutateData: async (callback) => callback(data),
      readData: async () => data,
    },
  },
});

test('deletion scrubs every person identifier and removes alias mappings', async () => {
  await mod.deletePersonData('project-1', 'user-1', 'actor-1');
  assert.equal(data.events.find((event) => event.id === 'event-main').distinctId.startsWith('anon_'), true);
  assert.equal(data.events.find((event) => event.id === 'event-alias').distinctId.startsWith('anon_'), true);
  assert.equal(data.events.find((event) => event.id === 'event-other').distinctId, 'other-user');
  assert.equal(data.eventsRaw.find((raw) => raw.id === 'raw-alias').payload.distinct_id.startsWith('anon_'), true);
  assert.equal(data.eventsRaw.find((raw) => raw.id === 'raw-other').payload.distinct_id, 'other-user');
  assert.equal(data.persons[0].optedOut, true);
  assert.equal(data.personAliases.some((alias) => alias.alias === 'device-7'), false);
  assert.equal(data.personAliases.some((alias) => alias.alias === 'other-user'), true);
  assert.equal(data.audits[0].action, 'privacy.delete');
});

test('an unknown identifier retains no-found-safe behavior and only records audit', async () => {
  const fresh = { persons: [], personAliases: [], events: [], eventsRaw: [], audits: [] };
  const isolated = await loadTypeScript('lib/server/privacy.ts', {
    root, aliasRoot: root,
    stubs: {
      '@/lib/server/ids': { id: () => 'audit-unknown' },
      '@/lib/server/clock': { nowIso: () => '2026-09-21T00:00:00.000Z' },
      '@/lib/server/store': { mutateData: async (callback) => callback(fresh), readData: async () => fresh },
    },
  });
  await isolated.deletePersonData('project-1', 'missing', 'actor-1');
  assert.equal(fresh.events.length, 0); assert.equal(fresh.persons.length, 0); assert.equal(fresh.audits.length, 1);
});

async function runDelete(data, target) {
 const subject = await loadTypeScript('lib/server/privacy.ts', {root, aliasRoot:root, stubs:{
  '@/lib/server/ids':{id:()=> 'audit-expanded'}, '@/lib/server/clock':{nowIso:()=> 'fixed'},
  '@/lib/server/store':{mutateData:async cb=>cb(data),readData:async()=>data}
 }});
 await subject.deletePersonData('project-1',target,'actor-1');
}
test('alias input discovers canonical-only and mapped-only history while preserving another project',async()=>{
 const data=structuredClone(fixture);
 data.persons[0].identifiers=['device-7'];
 data.personAliases.push({projectId:'project-1',alias:'mapped-only',canonicalDistinctId:'user-1'});
 data.events.push({id:'mapped',projectId:'project-1',distinctId:'mapped-only',properties:{email:'x',phone:'y'}});
 data.eventsRaw.push({id:'mixed',projectId:'project-1',payload:{distinct_id:'other-device',user_id:'user-1',$set:{email:'x',phone:'y'}}});
 const foreign={id:'foreign',projectId:'project-2',distinctId:'device-7',properties:{email:'keep'}};
 const foreignAlias={projectId:'project-2',alias:'device-7',canonicalDistinctId:'user-1'};
 data.events.push(foreign);data.personAliases.push(foreignAlias);
 await runDelete(data,'device-7');
 for(const id of ['event-main','event-alias','mapped']) {
  const row=data.events.find(x=>x.id===id);assert.equal(row.distinctId,'anon_'+id);assert.equal(row.properties.email,undefined);assert.equal(row.properties.phone,undefined);
 }
 assert.equal(data.events.find(x=>x.id==='foreign'),foreign);
 assert.equal(data.personAliases.find(x=>x.projectId==='project-2'),foreignAlias);
 assert.equal(data.personAliases.some(x=>x.projectId==='project-1'&&['device-7','mapped-only'].includes(x.alias)),false);
 const raw=data.eventsRaw.find(x=>x.id==='mixed').payload;
 assert.equal(raw.distinct_id,'anon_mixed');assert.equal(raw.user_id,undefined);assert.equal(raw.$set.email,null);assert.equal(raw.$set.phone,null);
 assert.equal(data.persons[0].canonicalDistinctId,'anon_person-1');assert.deepEqual(Array.from(data.persons[0].identifiers),['anon_person-1']);assert.equal(data.persons[0].properties.email,null);
 assert.equal(data.audits[0].actorUserId,'actor-1');assert.equal(data.audits[0].metadata.distinctId,'device-7');
});
test('missing person still scrubs matching orphan history and preserves unrelated rows',async()=>{
 const data=structuredClone(fixture);data.persons=[];
 await runDelete(data,'device-7');
 assert.equal(data.events.find(x=>x.id==='event-alias').distinctId,'anon_event-alias');
 assert.equal(data.events.find(x=>x.id==='event-main').distinctId,'user-1');
 assert.equal(data.eventsRaw[0].payload.distinct_id,'anon_raw-alias');
 assert.equal(data.personAliases.some(x=>x.alias==='device-7'),false);assert.equal(data.audits.length,1);
});

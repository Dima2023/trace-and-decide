import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, CodeBlock, DynamicTable, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Tabs, Tab, TabList, TabPanel, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const list = (xs) => (xs && xs.length ? xs.join(', ') : '—');
const GAP_LABEL = {
  'requirement-without-test': 'No test',
  'requirement-without-implementation': 'No task',
  'implementation-without-code': 'No code',
  'risk-without-control': 'Risk without control',
  'commit-without-issue': 'Commit without issue',
  'task-without-requirement': 'Task without requirement',
};

const App = () => {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [pack, setPack] = useState(null);

  useEffect(() => { invoke('getState').then(setState).catch((e) => setError(String(e))); }, []);

  if (error) return <SectionMessage appearance="error" title="Could not load"><Text>{error}</Text></SectionMessage>;
  if (!state) return <Spinner label="Loading" />;

  const traced = state.rows.filter((r) => r.tests.length && r.tasks.length && r.commits.length).length;

  return (
    <Stack space="space.200">
      <Heading as="h2">Trace & Decide — {state.projectKey}</Heading>
      <Inline space="space.100">
        <Lozenge appearance="success">{traced}/{state.rows.length} requirements fully traced</Lozenge>
        <Lozenge appearance={state.gaps.length ? 'removed' : 'success'}>{state.gaps.length} gaps</Lozenge>
        <Lozenge appearance="inprogress">{state.active.length} decisions in force</Lozenge>
        <Lozenge appearance={state.contradictions.length ? 'moved' : 'default'}>{state.contradictions.length} to review</Lozenge>
      </Inline>
      <Tabs id="tnd-tabs">
        <TabList>
          <Tab>Matrix</Tab>
          <Tab>Gaps</Tab>
          <Tab>Decisions</Tab>
          <Tab>Contradictions</Tab>
          <Tab>Audit pack</Tab>
        </TabList>
        <TabPanel>
          <DynamicTable
            head={{ cells: ['Requirement', 'Risks', 'Tasks', 'Code', 'Tests', 'Decisions'].map((c) => ({ key: c, content: c })) }}
            rows={state.rows.map((r) => ({
              key: r.requirement,
              cells: [
                { key: 'req', content: `${r.requirement} ${r.summary}` },
                { key: 'risk', content: list(r.risks) },
                { key: 'task', content: list(r.tasks) },
                { key: 'code', content: list(r.commits) },
                { key: 'test', content: list(r.tests) },
                { key: 'dec', content: list(r.decisions) },
              ],
            }))}
          />
        </TabPanel>
        <TabPanel>
          {state.gaps.length === 0 ? <Text>No gaps.</Text> : (
            <DynamicTable
              head={{ cells: [{ key: 'k', content: 'Kind' }, { key: 't', content: 'Detail' }] }}
              rows={state.gaps.map((g, i) => ({ key: `g${i}`, cells: [
                { key: 'k', content: <Lozenge appearance="removed">{GAP_LABEL[g.kind] || g.kind}</Lozenge> },
                { key: 't', content: g.text },
              ] }))}
            />
          )}
        </TabPanel>
        <TabPanel>
          <DynamicTable
            head={{ cells: ['ID', 'Date', 'Decision', 'Rationale', 'Source', 'Status'].map((c) => ({ key: c, content: c })) }}
            rows={state.decisions.map((d) => ({ key: d.id, cells: [
              { key: 'id', content: d.id },
              { key: 'date', content: (d.date || '').slice(0, 10) },
              { key: 'st', content: d.statement },
              { key: 'ra', content: d.rationale || '—' },
              { key: 'src', content: d.source },
              { key: 'status', content: state.active.includes(d.id)
                ? <Lozenge appearance="success">in force</Lozenge>
                : <Lozenge>superseded</Lozenge> },
            ] }))}
          />
        </TabPanel>
        <TabPanel>
          {state.contradictions.length === 0 ? <Text>Nothing contradicts a decision in force.</Text> : (
            <Stack space="space.100">
              {state.contradictions.map((c, i) => (
                <SectionMessage key={`c${i}`} appearance="warning" title={`${c.issue} vs ${c.decision}`}>
                  <Text>Decision: {c.statement}</Text>
                  <Text>Why flagged: {c.reason}</Text>
                  <Text>Needs a human: change the issue, or record a new decision that supersedes {c.decision}.</Text>
                </SectionMessage>
              ))}
            </Stack>
          )}
        </TabPanel>
        <TabPanel>
          <Stack space="space.100">
            <Box><Button appearance="primary" onClick={() => invoke('getAuditPack').then(setPack)}>Generate audit pack</Button></Box>
            {pack && <CodeBlock language="markdown" text={pack} />}
          </Stack>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);

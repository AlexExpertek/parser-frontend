import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';

import type { RunResponse } from '@/shared/api/types';
import { SpinStub, TableStub } from '@/test/stubs';
import TasksTable from './TasksTable.vue';

const task: RunResponse = {
  id: 41,
  kind: 'crawl',
  status: 'completed',
  trigger: 'manual',
  cancel_requested: false,
  pages_processed: 10,
  items_found: 2,
  errors_count: 0,
  error_message: null,
  params: {},
  created_at: '2026-12-24T10:00:00Z',
  started_at: '2026-12-24T10:00:01Z',
  finished_at: '2026-12-24T10:01:00Z',
};

const mountTable = (tasks: RunResponse[] = [task]) => {
  return mount(TasksTable, {
    props: {
      tasks,
      loading: false,
      total: tasks.length,
      page: 1,
      pageSize: 20,
    },
    global: {
      stubs: {
        'a-table': TableStub,
        'a-spin': SpinStub,
      },
    },
  });
};

describe('TasksTable', () => {
  it('opens a task when clicking the row', async () => {
    const wrapper = mountTable();
    const row = wrapper.find('tbody tr.pf-row-clickable');

    expect(row.exists()).toBe(true);
    await row.trigger('click');

    expect(wrapper.emitted('open')).toEqual([[41]]);
  });

  it('opens a task when clicking a cell inside the row', async () => {
    const wrapper = mountTable();
    await wrapper.find('tbody td').trigger('click');

    expect(wrapper.emitted('open')).toEqual([[41]]);
  });

  it('renders an empty state when there are no tasks', () => {
    const wrapper = mountTable([]);

    expect(wrapper.text()).toContain('Задач пока нет');
    expect(wrapper.text()).toContain('Запустить');
    expect(wrapper.find('tbody tr').exists()).toBe(false);
  });

  it('renders full collection kind and combined stats', () => {
    const wrapper = mountTable([{ ...task, id: 42, kind: 'full' }]);

    expect(wrapper.text()).toContain('Полный сбор');
    expect(wrapper.text()).toContain('10');
    expect(wrapper.text()).toContain('2');
  });
});

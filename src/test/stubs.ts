import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';

interface SelectOption {
  label?: string;
  value?: string | number;
}

type RowRecord = Record<string, unknown>;

export const ButtonStub = defineComponent({
  name: 'AButton',
  inheritAttrs: false,
  props: {
    disabled: Boolean,
    loading: Boolean,
    htmlType: String,
    danger: Boolean,
    type: String,
    size: String,
    block: Boolean,
  },
  emits: ['click'],
  setup(props, { slots, emit, attrs }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          type: props.htmlType === 'submit' ? 'submit' : 'button',
          disabled: props.disabled,
          onClick: (event: MouseEvent) => emit('click', event),
        },
        slots.default?.(),
      );
  },
});

export const InputStub = defineComponent({
  name: 'AInput',
  inheritAttrs: false,
  props: {
    value: { type: [String, Number] as PropType<string | number>, default: '' },
    placeholder: String,
    disabled: Boolean,
  },
  emits: ['update:value', 'pressEnter'],
  setup(props, { emit, attrs }) {
    return () =>
      h('input', {
        ...attrs,
        value: props.value ?? '',
        placeholder: props.placeholder,
        disabled: props.disabled,
        onInput: (event: Event) =>
          emit('update:value', (event.target as HTMLInputElement).value),
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter') emit('pressEnter', event);
        },
      });
  },
});

export const TextareaStub = defineComponent({
  name: 'ATextarea',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '' },
    rows: Number,
    disabled: Boolean,
    placeholder: String,
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    return () =>
      h('textarea', {
        ...attrs,
        value: props.value,
        rows: props.rows,
        disabled: props.disabled,
        placeholder: props.placeholder,
        onInput: (event: Event) =>
          emit('update:value', (event.target as HTMLTextAreaElement).value),
      });
  },
});

export const InputNumberStub = defineComponent({
  name: 'AInputNumber',
  inheritAttrs: false,
  props: {
    value: { type: [Number, String] as PropType<number | string | null>, default: null },
    disabled: Boolean,
    placeholder: String,
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    return () =>
      h('input', {
        ...attrs,
        type: 'number',
        value: props.value ?? '',
        placeholder: props.placeholder,
        disabled: props.disabled,
        onInput: (event: Event) => {
          const raw = (event.target as HTMLInputElement).value;
          emit('update:value', raw === '' ? null : Number(raw));
        },
      });
  },
});

export const SelectStub = defineComponent({
  name: 'ASelect',
  inheritAttrs: false,
  props: {
    value: { type: [String, Number], default: undefined },
    options: { type: Array as PropType<SelectOption[]>, default: () => [] },
    disabled: Boolean,
  },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    return () =>
      h(
        'select',
        {
          ...attrs,
          value: props.value,
          disabled: props.disabled,
          onChange: (event: Event) =>
            emit('update:value', (event.target as HTMLSelectElement).value),
        },
        props.options.map((option) =>
          h('option', { value: option.value }, option.label ?? String(option.value ?? '')),
        ),
      );
  },
});

export const SwitchStub = defineComponent({
  name: 'ASwitch',
  inheritAttrs: false,
  props: { checked: Boolean, disabled: Boolean },
  emits: ['update:checked'],
  setup(props, { emit, attrs }) {
    return () =>
      h('button', {
        ...attrs,
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked ? 'true' : 'false',
        disabled: props.disabled,
        onClick: () => emit('update:checked', !props.checked),
      });
  },
});

export const ModalStub = defineComponent({
  name: 'AModal',
  props: { open: Boolean, title: String },
  emits: ['update:open', 'cancel'],
  setup(props, { slots }) {
    return () =>
      props.open
        ? h('div', { class: 'modal-stub' }, [
            h('h2', { class: 'modal-stub__title' }, props.title),
            h('div', { class: 'modal-stub__body' }, slots.default?.()),
            h('div', { class: 'modal-stub__footer' }, slots.footer?.()),
          ])
        : null;
  },
});

export const DrawerStub = defineComponent({
  name: 'ADrawer',
  props: { open: Boolean, title: String },
  emits: ['update:open', 'close'],
  setup(props, { slots }) {
    return () =>
      props.open
        ? h('div', { class: 'drawer-stub' }, [
            h('h2', { class: 'drawer-stub__title' }, props.title),
            h('div', { class: 'drawer-stub__body' }, slots.default?.()),
          ])
        : null;
  },
});

export const PopconfirmStub = defineComponent({
  name: 'APopconfirm',
  props: { title: String, disabled: Boolean },
  emits: ['confirm', 'cancel'],
  setup(props, { slots, emit }) {
    return () =>
      h('div', { class: 'popconfirm-stub' }, [
        slots.default?.(),
        h(
          'button',
          {
            type: 'button',
            class: 'popconfirm-confirm',
            disabled: props.disabled,
            onClick: () => {
              if (!props.disabled) emit('confirm');
            },
          },
          'confirm',
        ),
      ]);
  },
});

export const CheckboxStub = defineComponent({
  name: 'ACheckbox',
  inheritAttrs: false,
  props: { checked: Boolean, disabled: Boolean },
  emits: ['update:checked'],
  setup(props, { emit, slots, attrs }) {
    return () =>
      h('label', { ...attrs, class: 'checkbox-stub' }, [
        h('input', {
          type: 'checkbox',
          checked: props.checked,
          disabled: props.disabled,
          onChange: (event: Event) =>
            emit('update:checked', (event.target as HTMLInputElement).checked),
        }),
        slots.default?.(),
      ]);
  },
});

export const SpinStub = defineComponent({
  name: 'ASpin',
  props: { spinning: Boolean },
  setup(_, { slots }) {
    return () => h('div', { class: 'spin-stub' }, slots.default?.());
  },
});

export const TagStub = defineComponent({
  name: 'ATag',
  setup(_, { slots }) {
    return () => h('span', { class: 'tag-stub' }, slots.default?.());
  },
});

export const AlertStub = defineComponent({
  name: 'AAlert',
  props: { message: String, type: String },
  setup(props) {
    return () => h('div', { class: 'alert-stub' }, props.message);
  },
});

export const SkeletonStub = defineComponent({
  name: 'ASkeleton',
  setup() {
    return () => h('div', { class: 'skeleton-stub' });
  },
});

export const TableStub = defineComponent({
  name: 'ATable',
  props: {
    columns: {
      type: Array as PropType<Array<{ key?: string; title?: string }>>,
      default: () => [],
    },
    dataSource: { type: Array as PropType<RowRecord[]>, default: () => [] },
    customRow: {
      type: Function as PropType<(record: RowRecord) => Record<string, unknown>>,
      default: undefined,
    },
  },
  setup(props, { slots }) {
    return () =>
      h('table', [
        h(
          'thead',
          [
            h(
              'tr',
              props.columns.map((column) => h('th', { key: column.key }, column.title)),
            ),
          ],
        ),
        h(
          'tbody',
          props.dataSource.map((record) => {
            const rowProps = props.customRow?.(record) ?? {};
            return h(
              'tr',
              { key: String(record.id), ...rowProps },
              props.columns.map((column) =>
                h('td', { key: column.key }, slots.bodyCell?.({ column, record })),
              ),
            );
          }),
        ),
      ]);
  },
});

import { ref } from 'vue';
import { useEventListener } from '@vueuse/core';

import { formatPollDeadline } from '@/utils/topic-poll-editor';

import type { Ref } from 'vue';
import type { DatePickerInstance, FormItemInstance } from 'element-plus';

import '@/styles/_topic-deadline-picker.scss';

export const topicEditorPopperOptions = {
  strategy: 'fixed' as const,
  modifiers: [
    {
      name: 'flip',
      enabled: false,
    },
    {
      name: 'preventOverflow',
      options: {
        rootBoundary: 'viewport',
        padding: 8,
        tether: false,
        altAxis: true,
      },
    },
  ],
};

export const topicDeadlinePopperOptions = {
  strategy: 'fixed' as const,
  modifiers: [
    {
      name: 'flip',
      options: {
        rootBoundary: 'viewport',
        padding: 8,
        fallbackPlacements: ['bottom-start', 'right-start', 'left-start'],
        altAxis: false,
      },
    },
    {
      name: 'preventOverflow',
      options: {
        rootBoundary: 'viewport',
        padding: 8,
        tether: false,
        altAxis: false,
      },
    },
  ],
};

export const useTopicDeadline = (
  draft: Readonly<Ref<{ deadline: string }>>,
  editorRoot: Ref<HTMLElement | undefined>,
  { minDuration, maxDuration }: { minDuration: number; maxDuration: number },
): {
  deadlineField: Ref<FormItemInstance | undefined>;
  deadlinePicker: Ref<DatePickerInstance | undefined>;
  datePickerVisible: Ref<boolean>;
  disabledDate: (date: Date) => boolean;
  disabledHours: () => number[];
  disabledMinutes: (hour: number) => number[];
  updateDeadline: (value: string) => void;
} => {
  const deadlineField = ref<FormItemInstance>();
  const deadlinePicker = ref<DatePickerInstance>();
  const datePickerVisible = ref(false);

  const scrollArea = () => {
    return editorRoot.value?.closest('.el-scrollbar__wrap');
  };

  useEventListener(scrollArea, 'scroll', () => {
    const area = scrollArea();
    const field = deadlineField.value?.$el as HTMLElement | undefined;

    if (!datePickerVisible.value || !area || !field) {
      return;
    }

    const scrollRect = area.getBoundingClientRect();
    const rect = field.getBoundingClientRect();

    if (rect.bottom <= scrollRect.top || rect.top >= scrollRect.bottom) {
      deadlinePicker.value?.handleClose();
    }
  });

  const disabledDate = (date: Date): boolean => {
    const now = Date.now();
    const firstDay = new Date(now + minDuration);
    firstDay.setHours(0, 0, 0, 0);

    return date.getTime() < firstDay.getTime() || date.getTime() > now + maxDuration;
  };

  const getDeadlineTime = (hour: number, minute: number) => {
    const date = new Date(draft.value.deadline);
    date.setHours(hour, minute, 0, 0);

    return date.getTime();
  };

  const disabledHours = (): number[] => {
    const now = Date.now();
    const earliest = now + minDuration;
    const latest = now + maxDuration;
    const hours = Array.from({ length: 24 }, (_value, hour) => {
      return hour;
    });

    return hours.filter((hour) => {
      const start = getDeadlineTime(hour, 0);
      const end = getDeadlineTime(hour, 59);

      return end < earliest || start > latest;
    });
  };

  const disabledMinutes = (hour: number): number[] => {
    const now = Date.now();
    const earliest = now + minDuration;
    const latest = now + maxDuration;
    const minutes = Array.from({ length: 60 }, (_value, minute) => {
      return minute;
    });

    return minutes.filter((minute) => {
      const time = getDeadlineTime(hour, minute);

      return time < earliest || time > latest;
    });
  };

  const updateDeadline = (value: string) => {
    const timestamp = new Date(value).getTime();

    if (!Number.isFinite(timestamp)) {
      draft.value.deadline = value;
      return;
    }

    const now = Date.now();
    const minute = 60 * 1000;
    const earliest = Math.ceil((now + minDuration) / minute) * minute;
    const latest = Math.floor((now + maxDuration) / minute) * minute;
    const deadline = Math.min(Math.max(timestamp, earliest), latest);
    draft.value.deadline = formatPollDeadline(deadline);
  };

  return {
    deadlineField,
    deadlinePicker,
    datePickerVisible,
    disabledDate,
    disabledHours,
    disabledMinutes,
    updateDeadline,
  };
};

import { Alert, App, Button, Divider, Form, InputNumber, Modal, Skeleton, Switch } from 'antd';
import { useEffect, useState } from 'react';
import { extractApiError } from '../../api/client';
import { getTollBotSettings, setTollBotGroupDeleteTimes } from '../../api/toll-bot.api';
import type { TollBotGroup, TollBotGroupDeleteTimes, TollBotSettings } from '../../types/toll-bot';
import { formatDayTime } from '../../utils/formatters';
import { SERVICE_DELETE_HINT, serviceDeleteProblem } from './serviceDelete';

interface Props {
  group: TollBotGroup | null;
  onClose: () => void;
  onSaved: (group: TollBotGroup) => void;
}

/** The form: the four times plus the join/left switch. */
type DeleteForm = TollBotGroupDeleteTimes & { deleteServiceMessages: boolean };

const EMPTY: DeleteForm = {
  replyDeleteMinutes: null,
  limitDeleteSeconds: null,
  inlinePickDeleteMinutes: null,
  activateDeleteMinutes: null,
  deleteServiceMessages: false,
};

/** "5 min", "never", "1 h", "1 h 30 min". */
function minutesText(minutes: number): string {
  if (minutes === 0) return 'never';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

function secondsText(seconds: number): string {
  return seconds === 0 ? 'never' : `${seconds} s`;
}

/** Empty field = null = the bot-wide Settings value. */
function orNull(value: number | null | undefined): number | null {
  return value == null ? null : value;
}

/**
 * One group's own auto-delete times. An empty field follows the bot-wide
 * Settings (shown as the placeholder); 0 = never delete.
 */
export function TollBotGroupDeleteModal({ group, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<DeleteForm>();
  const [settings, setSettings] = useState<TollBotSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!group) return;
    form.setFieldsValue({
      ...(group.deleteTimes ?? EMPTY),
      deleteServiceMessages: group.deleteServiceMessages ?? false,
    });
    getTollBotSettings()
      .then(setSettings)
      .catch((err: unknown) => void message.error(extractApiError(err)));
  }, [group, form, message]);

  async function save(values: DeleteForm) {
    if (!group) return;
    setSaving(true);
    try {
      const times: TollBotGroupDeleteTimes = {
        replyDeleteMinutes: orNull(values.replyDeleteMinutes),
        limitDeleteSeconds: orNull(values.limitDeleteSeconds),
        inlinePickDeleteMinutes: orNull(values.inlinePickDeleteMinutes),
        activateDeleteMinutes: orNull(values.activateDeleteMinutes),
      };
      // Sent only when it changed (turning it on re-checks the bot's rights);
      // an older backend has no switch at all.
      const serviceDelete = values.deleteServiceMessages === true;
      const switchChanged =
        group.deleteServiceMessages !== undefined && serviceDelete !== group.deleteServiceMessages;
      const saved = await setTollBotGroupDeleteTimes(group.chatId, {
        ...times,
        ...(switchChanged ? { deleteServiceMessages: serviceDelete } : {}),
      });
      const problem = serviceDeleteProblem(saved);
      const isDefault = Object.values(times).every((value) => value == null) && !serviceDelete;
      if (problem) void message.warning(`Saved, but join/left messages cannot be deleted: ${problem}`, 8);
      else void message.success(isDefault ? 'Group reset to default' : 'Auto-delete saved for this group');
      onSaved(saved);
      onClose();
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  const problem = group ? serviceDeleteProblem(group) : null;
  const deleted = group?.serviceMessagesDeleted ?? 0;

  const global = (value: number | undefined, text: (n: number) => string) =>
    value === undefined ? 'Settings value' : `Settings: ${text(value)}`;

  return (
    <Modal
      open={group !== null}
      title={`Auto-delete · ${group?.title || 'Untitled group'}`}
      onCancel={onClose}
      destroyOnHidden
      footer={[
        <Button key="reset" onClick={() => void save(EMPTY)} disabled={saving}>
          Reset to default
        </Button>,
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="save" type="primary" loading={saving} onClick={() => form.submit()}>
          Save
        </Button>,
      ]}
    >
      {settings ? (
        <Form form={form} layout="vertical" onFinish={(values) => void save(values)}>
          <p className="cell-sub" style={{ marginTop: 0 }}>
            Only for this group. Empty = the value in Settings; 0 = never delete. Applies to messages sent from now
            on.
          </p>
          <Form.Item
            name="replyDeleteMinutes"
            label="Toll answer and other replies"
            extra={global(settings.replyDeleteMinutes, minutesText)}
          >
            <InputNumber
              min={0}
              max={2760}
              precision={0}
              placeholder={String(settings.replyDeleteMinutes)}
              suffix="min"
              style={{ width: 180 }}
            />
          </Form.Item>
          <Form.Item
            name="limitDeleteSeconds"
            label="Daily-limit message"
            extra={global(settings.limitDeleteSeconds, secondsText)}
          >
            <InputNumber
              min={0}
              max={3600}
              precision={0}
              placeholder={String(settings.limitDeleteSeconds)}
              suffix="sec"
              style={{ width: 180 }}
            />
          </Form.Item>
          <Form.Item
            name="inlinePickDeleteMinutes"
            label="Lane picked with the inline list"
            extra={`${global(settings.inlinePickDeleteMinutes, minutesText)} · the bot must be an admin allowed to delete messages`}
          >
            <InputNumber
              min={0}
              max={2760}
              precision={0}
              placeholder={String(settings.inlinePickDeleteMinutes)}
              suffix="min"
              style={{ width: 180 }}
            />
          </Form.Item>
          <Form.Item
            name="activateDeleteMinutes"
            label="Activation messages (how-to, already activated, disconnected)"
            extra={global(settings.activateDeleteMinutes, minutesText)}
            style={group?.deleteServiceMessages === undefined ? { marginBottom: 0 } : undefined}
          >
            <InputNumber
              min={0}
              max={2760}
              precision={0}
              placeholder={settings.activateDeleteMinutes === undefined ? '' : String(settings.activateDeleteMinutes)}
              suffix="min"
              style={{ width: 180 }}
            />
          </Form.Item>
          {group?.deleteServiceMessages !== undefined ? (
            <>
              <Divider style={{ margin: '4px 0 16px' }} />
              <Form.Item
                name="deleteServiceMessages"
                label='"X joined / left the group" messages'
                valuePropName="checked"
                extra={
                  <>
                    {SERVICE_DELETE_HINT} Off by default.
                    {deleted > 0
                      ? ` Deleted so far: ${deleted}${group.lastServiceDeleteAt ? ` (last ${formatDayTime(group.lastServiceDeleteAt)})` : ''}.`
                      : null}
                  </>
                }
                style={{ marginBottom: problem ? 12 : 0 }}
              >
                <Switch checkedChildren="Delete" unCheckedChildren="Keep" />
              </Form.Item>
              {problem ? <Alert type="error" showIcon message="Cannot delete them now" description={problem} /> : null}
            </>
          ) : null}
        </Form>
      ) : (
        <Skeleton active paragraph={{ rows: 6 }} />
      )}
    </Modal>
  );
}

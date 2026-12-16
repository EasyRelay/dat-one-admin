import {
  ClockCircleOutlined,
  CompassOutlined,
  DashboardOutlined,
  LockOutlined,
  NotificationOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import { App, Button, Form, Input, InputNumber, Modal, Progress, Radio, Skeleton, Switch } from 'antd';
import { useEffect, useState, type ReactNode } from 'react';
import { extractApiError } from '../../api/client';
import { getTollBotSettings, updateTollBotSettings } from '../../api/toll-bot.api';
import type { TollBotSettings } from '../../types/toll-bot';
import {
  minutesText,
  toTollBotFormValues,
  toTollBotSettingsPayload,
  type TollBotSettingsFormValues,
} from './tollBotSettingsForm';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (settings: TollBotSettings) => void;
}

type SectionKey = 'limits' | 'promo' | 'directions' | 'delete' | 'access';

const SECTIONS: { key: SectionKey; label: string; hint: string; icon: ReactNode }[] = [
  { key: 'limits', label: 'Limits', hint: 'Routes per user, TollGuru per day', icon: <DashboardOutlined /> },
  { key: 'promo', label: 'Promo button', hint: 'Button under every result', icon: <NotificationOutlined /> },
  { key: 'directions', label: 'Directions', hint: 'Get directions, map page', icon: <CompassOutlined /> },
  { key: 'delete', label: 'Auto-delete', hint: 'When bot messages disappear', icon: <ClockCircleOutlined /> },
  { key: 'access', label: 'Groups & private chat', hint: 'Who can switch the bot on', icon: <LockOutlined /> },
];

/** One setting: what it is on the left, the control on the right. */
function Row({
  title,
  desc,
  meta,
  control,
  block,
}: {
  title: string;
  desc?: ReactNode;
  /** Small chips under the text: "Now: 5", "Default: 20". */
  meta?: ReactNode;
  control: ReactNode;
  /** Control under the text (wide inputs, choice cards). */
  block?: boolean;
}) {
  return (
    <div className={`v3-set-row${block ? ' v3-set-row--block' : ''}`}>
      <div className="v3-set-text">
        <div className="v3-set-title">{title}</div>
        {desc ? <div className="v3-set-desc">{desc}</div> : null}
        {meta ? <div className="v3-set-meta">{meta}</div> : null}
      </div>
      <div className="v3-set-control">{control}</div>
    </div>
  );
}

function Chip({ children, tone }: { children: ReactNode; tone?: 'now' }) {
  return <span className={`v3-chip${tone ? ` v3-chip--${tone}` : ''}`}>{children}</span>;
}

/** A radio option drawn as a card: name on top, what it does under it. */
function Choice({ value, title, desc }: { value: string; title: string; desc: string }) {
  return (
    <Radio value={value} className="v3-choice">
      <span className="v3-choice-title">{title}</span>
      <span className="v3-choice-desc">{desc}</span>
    </Radio>
  );
}

/**
 * v3 (change1) toll bot settings: a section menu on the left, one setting per
 * row. Same fields and the same save as the classic modal
 * (tollBotSettingsForm.ts). Every section stays mounted (hidden ones with
 * CSS), so the whole form is saved whichever section is open.
 */
export function TollBotSettingsModalV3({ open, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<TollBotSettingsFormValues>();
  const [settings, setSettings] = useState<TollBotSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [section, setSection] = useState<SectionKey>('limits');
  const promoOn = Form.useWatch('promoOn', form);
  const capOn = Form.useWatch('dailyFetchCapEnabled', form);

  useEffect(() => {
    if (!open) return;
    getTollBotSettings()
      .then((loaded) => {
        setSettings(loaded);
        form.setFieldsValue(toTollBotFormValues(loaded));
      })
      .catch((err: unknown) => void message.error(extractApiError(err)));
  }, [open, form, message]);

  async function handleSubmit(values: TollBotSettingsFormValues) {
    if (!settings) return;
    setSaving(true);
    try {
      const saved = await updateTollBotSettings(toTollBotSettingsPayload(values, settings));
      void message.success('Settings saved');
      onSaved(saved);
      onClose();
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  // A failed rule may sit in a section that is not open: show that section.
  function onFinishFailed({ errorFields }: { errorFields: { name: (string | number)[] }[] }) {
    const field = String(errorFields[0]?.name[0] ?? '');
    if (field.startsWith('promo')) setSection('promo');
  }

  const usedPct =
    settings && settings.dailyFetchCap > 0
      ? Math.min(100, Math.round((settings.fetchCapUsedToday / settings.dailyFetchCap) * 100))
      : 0;
  const usedTone = usedPct >= 100 ? 'bad' : usedPct >= 80 ? 'warn' : 'ok';

  const sectionClass = (key: SectionKey) => `v3-set-section${section === key ? '' : ' v3-set-section--hidden'}`;
  const current = SECTIONS.find((s) => s.key === section) ?? SECTIONS[0];

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={880}
      centered
      destroyOnHidden
      afterClose={() => {
        setSettings(null);
        setDirty(false);
        setSection('limits');
      }}
      className="v3-settings-modal"
      title={
        <div className="v3-settings-head">
          <span className="v3-settings-head-icon">
            <RobotOutlined />
          </span>
          <div>
            <div className="v3-settings-head-title">Telegram bot settings</div>
            <div className="v3-settings-head-sub">@easydat_bot · applies to new messages unless noted</div>
          </div>
        </div>
      }
      footer={
        <div className="v3-settings-foot">
          <span className="v3-settings-dirty">{dirty ? '● Unsaved changes' : ''}</span>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={saving} disabled={!settings} onClick={() => form.submit()}>
            Save changes
          </Button>
        </div>
      }
    >
      {!settings ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <div className="v3-settings">
          <nav className="v3-settings-nav" aria-label="Settings sections">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                className={`v3-settings-nav-btn${s.key === section ? ' v3-settings-nav-btn--active' : ''}`}
                onClick={() => setSection(s.key)}
              >
                <span className="v3-settings-nav-icon">{s.icon}</span>
                <span>
                  <span className="v3-settings-nav-label">{s.label}</span>
                  <span className="v3-settings-nav-hint">{s.hint}</span>
                </span>
              </button>
            ))}
          </nav>

          <Form
            form={form}
            layout="vertical"
            className="v3-settings-body"
            onFinish={handleSubmit}
            onFinishFailed={onFinishFailed}
            onValuesChange={() => setDirty(true)}
            requiredMark={false}
          >
            <h3 className="v3-settings-section-title">{current.label}</h3>

            {/* ---- Limits ---- */}
            <div className={sectionClass('limits')}>
              <div className={`v3-usage-meter v3-usage-meter--${capOn ? usedTone : 'ok'}`}>
                <div className="v3-usage-meter-top">
                  <span>TollGuru requests used today (all Telegram users)</span>
                  <b>
                    {settings.fetchCapUsedToday}
                    {capOn ? ` / ${settings.dailyFetchCap}` : ' · no cap'}
                  </b>
                </div>
                {capOn ? (
                  <Progress
                    percent={usedPct}
                    showInfo={false}
                    size="small"
                    strokeColor={usedTone === 'bad' ? '#dc2626' : usedTone === 'warn' ? '#d97706' : '#16a34a'}
                  />
                ) : null}
              </div>

              <Row
                title="Routes per user per day"
                desc="For users without their own limit. The day starts at midnight US Eastern."
                meta={
                  <>
                    <Chip tone="now">Now: {settings.dailyLaneLimit}</Chip>
                    <Chip>Empty = default {settings.envDailyLaneLimit}</Chip>
                  </>
                }
                control={
                  <Form.Item name="dailyLaneLimit" noStyle>
                    <InputNumber min={1} max={1000} precision={0} placeholder={String(settings.envDailyLaneLimit)} style={{ width: 130 }} />
                  </Form.Item>
                }
              />
              <Row
                title="Full routes once a day"
                desc="On: only the first result of the day can open every route; later ones show the cheapest. Off: every result can."
                control={
                  <Form.Item name="fullRoutesDailyLimitEnabled" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                }
              />
              <Row
                title="Daily cap on TollGuru requests"
                desc="One ceiling for all Telegram users together. Off: only each user's own daily routes apply."
                control={
                  <Form.Item name="dailyFetchCapEnabled" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                }
              />
              <Row
                title="TollGuru requests per day"
                desc="Only new routes count — routes already in the cache are free. 0 = cache only."
                meta={<Chip>Empty = default {settings.envDailyFetchCap}</Chip>}
                control={
                  <Form.Item name="dailyFetchCap" noStyle>
                    <InputNumber
                      min={0}
                      max={100000}
                      precision={0}
                      disabled={!capOn}
                      placeholder={String(settings.envDailyFetchCap)}
                      style={{ width: 130 }}
                    />
                  </Form.Item>
                }
              />
            </div>

            {/* ---- Promo button ---- */}
            <div className={sectionClass('promo')}>
              <Row
                title="Show a button under every result"
                desc="A link button under each toll answer the bot sends."
                control={
                  <Form.Item name="promoOn" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                }
              />
              <div className={`v3-promo${promoOn ? '' : ' v3-promo--off'}`}>
                <Form.Item
                  name="promoText"
                  label="Button text"
                  rules={[
                    { required: promoOn, whitespace: true, message: 'Enter the button text' },
                    { max: 64, message: 'At most 64 characters' },
                  ]}
                >
                  <Input disabled={!promoOn} placeholder={settings.promoDefaultText} maxLength={64} showCount />
                </Form.Item>
                <Form.Item
                  name="promoUrl"
                  label="Link"
                  rules={[
                    { required: promoOn, message: 'Enter the link' },
                    { type: 'url', message: 'Enter a full https:// link' },
                    { pattern: /^https:\/\//, message: 'The link must start with https://' },
                  ]}
                >
                  <Input disabled={!promoOn} placeholder={settings.promoDefaultUrl} />
                </Form.Item>
                <div className="v3-promo-preview">
                  <span className="v3-promo-preview-label">Preview</span>
                  <span className="v3-promo-preview-btn">
                    <Form.Item noStyle shouldUpdate>
                      {() => form.getFieldValue('promoText') || settings.promoDefaultText}
                    </Form.Item>
                  </span>
                </div>
              </div>
            </div>

            {/* ---- Directions ---- */}
            <div className={sectionClass('directions')}>
              <Row
                block
                title="When someone taps Get directions"
                desc="For cards sent from now on; cards already in chats keep what they had."
                control={
                  <Form.Item name="directionsMode" noStyle>
                    <Radio.Group className="v3-choices">
                      <Choice value="link" title="Open a link" desc="The directions page with a Copy button, or the bot's private chat." />
                      <Choice value="chat" title="Post in the chat" desc="One collapsed block in the group; deleted after 5 min like the card." />
                    </Radio.Group>
                  </Form.Item>
                }
              />
              <Row
                block
                title="Directions page look (map.easydat.us)"
                desc="Applies at once, also to links already sent."
                control={
                  <Form.Item name="directionsPageStyle" noStyle>
                    <Radio.Group className="v3-choices">
                      <Choice value="classic" title="Classic" desc="One column, big Copy directions button, no site menu." />
                      <Choice value="modern" title="Modern" desc="Easy DAT site look: menu, costs card, numbered steps." />
                    </Radio.Group>
                  </Form.Item>
                }
              />
              <Row
                block
                title="Map on the directions page"
                desc="Shown in both looks."
                control={
                  <Form.Item name="directionsMap" noStyle>
                    <Radio.Group className="v3-choices">
                      <Choice value="google" title="Google Maps" desc="Google's free map, following the card's Google Maps link." />
                      <Choice value="osm" title="OpenStreetMap" desc="The exact TollGuru route line." />
                    </Radio.Group>
                  </Form.Item>
                }
              />
            </div>

            {/* ---- Auto-delete ---- */}
            <div className={sectionClass('delete')}>
              <div className="v3-set-note">0 = never delete. Empty = the default. Telegram lets bots delete only within 48 h (max 2760 min).</div>
              <Row
                title="Result card"
                desc="The toll answer (map + prices), and the bot's other replies in a group."
                meta={
                  <>
                    <Chip tone="now">Now: {minutesText(settings.replyDeleteMinutes)}</Chip>
                    <Chip>Default: {minutesText(settings.replyDeleteMinutesDefault)}</Chip>
                  </>
                }
                control={
                  <Form.Item name="replyDeleteMinutes" noStyle>
                    <InputNumber min={0} max={2760} precision={0} placeholder={String(settings.replyDeleteMinutesDefault)} suffix="min" style={{ width: 130 }} />
                  </Form.Item>
                }
              />
              <Row
                title="Daily-limit message"
                desc="The “you used today's routes” reply."
                meta={
                  <>
                    <Chip tone="now">
                      Now: {settings.limitDeleteSeconds === 0 ? 'never' : `${settings.limitDeleteSeconds} s`}
                    </Chip>
                    <Chip>Default: {settings.limitDeleteSecondsDefault} s</Chip>
                  </>
                }
                control={
                  <Form.Item name="limitDeleteSeconds" noStyle>
                    <InputNumber min={0} max={3600} precision={0} placeholder={String(settings.limitDeleteSecondsDefault)} suffix="sec" style={{ width: 130 }} />
                  </Form.Item>
                }
              />
              <Row
                title="Route picked with @easydat_bot"
                desc="The user's own “🚚 City → City” message. In a group the bot must be an admin that may delete."
                meta={
                  <>
                    <Chip tone="now">Now: {minutesText(settings.inlinePickDeleteMinutes)}</Chip>
                    <Chip>Default: {minutesText(settings.inlinePickDeleteMinutesDefault)}</Chip>
                  </>
                }
                control={
                  <Form.Item name="inlinePickDeleteMinutes" noStyle>
                    <InputNumber min={0} max={2760} precision={0} placeholder={String(settings.inlinePickDeleteMinutesDefault)} suffix="min" style={{ width: 130 }} />
                  </Form.Item>
                }
              />
              {settings.activateDeleteMinutes !== undefined && settings.activateDeleteMinutesDefault !== undefined ? (
                <Row
                  title="Activation messages in a group"
                  desc="How-to, “already activated”, expired connect links. Never deleted in the private chat."
                  meta={
                    <>
                      <Chip tone="now">Now: {minutesText(settings.activateDeleteMinutes)}</Chip>
                      <Chip>Default: {minutesText(settings.activateDeleteMinutesDefault)}</Chip>
                    </>
                  }
                  control={
                    <Form.Item name="activateDeleteMinutes" noStyle>
                      <InputNumber min={0} max={2760} precision={0} placeholder={String(settings.activateDeleteMinutesDefault)} suffix="min" style={{ width: 130 }} />
                    </Form.Item>
                  }
                />
              ) : null}
            </div>

            {/* ---- Groups & private chat ---- */}
            <div className={sectionClass('access')}>
              <Row
                title="Groups can be switched on from Easy DAT"
                desc="On: any Easy DAT user can turn the bot on in one group (Profile → Telegram toll bot). Off: only groups you switch On in the Groups tab. Your On / Off always wins."
                control={
                  <Form.Item name="newGroupsEnabled" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                }
              />
              <Row
                title="Private chat can be switched on from Easy DAT"
                desc="On: an Easy DAT user can connect one Telegram and calculate in the private chat. Off: only users you allow (Private column). Directions always arrive there."
                control={
                  <Form.Item name="privateChatEnabled" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                }
              />
            </div>
          </Form>
        </div>
      )}
    </Modal>
  );
}

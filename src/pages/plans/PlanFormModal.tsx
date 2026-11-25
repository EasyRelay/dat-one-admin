import {
  App,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Switch,
} from 'antd';
import { useEffect, useState } from 'react';
import { usePlansStore } from '../../store/plans.store';
import { formModalProps } from '../../theme/modal';
import {
  defaultFeatures,
  EXT_FEATURE_KEYS,
  EXT_FEATURE_LABELS,
  type ExtFeatureKey,
} from '../../types/features';
import type { ExtPlan } from '../../types/plan';

interface Props {
  open: boolean;
  plan: ExtPlan | null;
  onClose: () => void;
}

interface FormValues {
  code: string;
  name: string;
  description: string;
  price: number;
  currency: 'UZS' | 'USD';
  defaultDurationDays: number;
  isActive: boolean;
  isTrialPlan: boolean;
  trialDays: number;
  stripePriceId: string;
  hasStripeTrial: boolean;
  stripeTrialDays: number;
  easyrelayFreeDays: number;
  features: ExtFeatureKey[];
}

export function PlanFormModal({ open, plan, onClose }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const createPlan = usePlansStore((s) => s.createPlan);
  const updatePlan = usePlansStore((s) => s.updatePlan);
  const hydrate = usePlansStore((s) => s.hydrate);
  const [saving, setSaving] = useState(false);
  const isEdit = !!plan;
  /** "EasyRelay days" only means something on the built-in free plan. */
  const isFreePlan = plan?.code === 'free';

  useEffect(() => {
    if (!open) return;
    if (plan) {
      form.setFieldsValue({
        code: plan.code,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: plan.currency,
        defaultDurationDays: plan.defaultDurationDays,
        isActive: plan.isActive,
        isTrialPlan: plan.trialDays !== null,
        trialDays: plan.trialDays ?? 7,
        stripePriceId: plan.stripePriceId ?? '',
        hasStripeTrial: plan.stripeTrialDays !== null,
        stripeTrialDays: plan.stripeTrialDays ?? 90,
        easyrelayFreeDays: plan.easyrelayFreeDays ?? 120,
        features: EXT_FEATURE_KEYS.filter((key) => plan.features[key]),
      });
    } else {
      form.setFieldsValue({
        code: '',
        name: '',
        description: '',
        price: 0,
        currency: 'UZS',
        defaultDurationDays: 30,
        isActive: true,
        isTrialPlan: false,
        trialDays: 7,
        stripePriceId: '',
        hasStripeTrial: false,
        stripeTrialDays: 90,
        easyrelayFreeDays: 120,
        features: EXT_FEATURE_KEYS.filter((key) =>
          ['darkMode', 'leftMenu', 'routeMap'].includes(key),
        ),
      });
    }
  }, [open, plan, form]);

  async function handleSubmit(values: FormValues) {
    const features = defaultFeatures(false);
    for (const key of values.features) features[key] = true;
    // The switch and the number are one field on the wire: null means "not the
    // trial plan", and only one plan may hold it.
    const trialDays = values.isTrialPlan ? values.trialDays : null;
    // Empty box = let the backend create/keep the Stripe price. A typed id
    // adopts an existing price and suppresses the auto-sync for this save.
    const stripePriceId = values.stripePriceId.trim() || undefined;
    // One field on the wire: null means Stripe charges immediately.
    const stripeTrialDays = values.hasStripeTrial ? values.stripeTrialDays : null;

    setSaving(true);
    try {
      if (isEdit && plan) {
        await updatePlan(plan.id, {
          name: values.name,
          description: values.description,
          price: values.price,
          currency: values.currency,
          defaultDurationDays: values.defaultDurationDays,
          isActive: values.isActive,
          trialDays,
          stripePriceId,
          stripeTrialDays,
          ...(isFreePlan ? { easyrelayFreeDays: values.easyrelayFreeDays } : {}),
          features,
        });
        void message.success('Plan updated');
      } else {
        await createPlan({
          code: values.code.trim().toLowerCase(),
          name: values.name,
          description: values.description,
          price: values.price,
          currency: values.currency,
          defaultDurationDays: values.defaultDurationDays,
          isActive: values.isActive,
          trialDays,
          stripePriceId,
          stripeTrialDays,
          features,
        });
        void message.success('Plan created');
      }
      // Marking this plan as the trial clears the flag on whichever plan held
      // it before, so the whole list is re-read rather than patched.
      await hydrate();
      onClose();
    } catch (err) {
      void message.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={isEdit ? 'Edit plan' : 'Create plan'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      okText={isEdit ? 'Save' : 'Create'}
      width={560}
      destroyOnHidden
      {...formModalProps}
    >
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        {!isEdit && (
          <Form.Item
            name="code"
            label="Code"
            rules={[
              { required: true },
              { pattern: /^[a-z0-9-]+$/, message: 'lowercase letters, numbers, -' },
            ]}
          >
            <Input placeholder="pro" />
          </Form.Item>
        )}
        <Form.Item name="name" label="Name" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item name="description" label="Description">
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item name="price" label="Price" rules={[{ required: true }]}>
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="currency" label="Currency" rules={[{ required: true }]}>
          <Select
            options={[
              { value: 'UZS', label: 'UZS' },
              { value: 'USD', label: 'USD' },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="defaultDurationDays"
          label="Default duration (days)"
          rules={[{ required: true }]}
        >
          <InputNumber min={1} style={{ width: '100%' }} />
        </Form.Item>
        {isFreePlan && (
          <Form.Item
            name="easyrelayFreeDays"
            label="EasyRelay days"
            tooltip="Days an account opened through EasyRelay gets. A standalone account that links an EasyRelay Pro email is brought up to this total (bonus = this − Default duration)."
            rules={[{ required: true }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        )}
        <Form.Item name="isActive" label="Active" valuePropName="checked">
          <Switch />
        </Form.Item>

        <Form.Item
          name="isTrialPlan"
          label="Free trial plan"
          valuePropName="checked"
          extra="Every new account starts on this plan automatically. Only one plan can be the trial — turning it on here turns it off elsewhere."
        >
          <Switch />
        </Form.Item>
        <Form.Item
          noStyle
          shouldUpdate={(before: FormValues, after: FormValues) =>
            before.isTrialPlan !== after.isTrialPlan
          }
        >
          {({ getFieldValue }) =>
            getFieldValue('isTrialPlan') ? (
              <Form.Item
                name="trialDays"
                label="Trial length (days)"
                rules={[{ required: true }]}
              >
                <InputNumber min={1} max={365} style={{ width: '100%' }} />
              </Form.Item>
            ) : null
          }
        </Form.Item>

        <Form.Item
          name="stripePriceId"
          label="Stripe price ID"
          extra="Paste the recurring price you created in the Stripe dashboard — a plan without one cannot be checked out. Editing the amount here does NOT change what Stripe charges: create a new price there and paste it, or use Sync from Stripe."
          rules={[
            {
              pattern: /^(price_[A-Za-z0-9]+)?$/,
              message: 'Must look like price_1AbC…',
            },
          ]}
        >
          <Input placeholder="price_1UCwUa7Pzd96zx5QO6ogb9os" allowClear />
        </Form.Item>

        <Form.Item
          name="hasStripeTrial"
          label="Stripe trial (card taken up front)"
          valuePropName="checked"
          extra="Checkout shows “$0.00 due today”, keeps the customer's card, and starts billing when the trial ends. Do NOT combine with “Free trial plan” above — that one is our card-free sign-up grant, and both together give the same person two trials."
        >
          <Switch />
        </Form.Item>
        <Form.Item
          noStyle
          shouldUpdate={(before: FormValues, after: FormValues) =>
            before.hasStripeTrial !== after.hasStripeTrial
          }
        >
          {({ getFieldValue }) =>
            getFieldValue('hasStripeTrial') ? (
              <Form.Item
                name="stripeTrialDays"
                label="Stripe trial length (days)"
                rules={[{ required: true }]}
                extra="Applies to new checkouts only. Subscriptions already running keep the terms they were created with."
              >
                <InputNumber min={1} max={730} style={{ width: '100%' }} />
              </Form.Item>
            ) : null
          }
        </Form.Item>

        <Form.Item
          name="features"
          label="Features"
          rules={[{ required: true, message: 'Pick at least one feature' }]}
        >
          <Checkbox.Group
            options={EXT_FEATURE_KEYS.map((key) => ({
              value: key,
              label: EXT_FEATURE_LABELS[key],
            }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

import {
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useState } from "react";
import {
  deletePayment,
  listPayments,
  updatePaymentStatus,
} from "../api/payments.api";
import { extractApiError } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { PaymentSourceTag } from "../components/PaymentSourceTag";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useListRequest } from "../hooks/useListRequest";
import { useServerInfo } from "../hooks/useServerInfo";
import { useIsV3 } from "../hooks/useUiStyle";
import { usePlansStore } from "../store/plans.store";
import type { ExtPayment, PaymentStatus, PaymentView } from "../types/payment";
import {
  daysUntil,
  formatDate,
  formatDayTime,
  formatMoney,
} from "../utils/formatters";
import { isCardTrial, paymentStatusColor } from "../utils/payments";
import { GrantPlanModal } from "./users/GrantPlanModal";

type PaymentsTab = PaymentView | "all";

const TABS: { value: PaymentsTab; label: string }[] = [
  { value: "money", label: "Payments" },
  { value: "cardTrials", label: "Card trials" },
  { value: "all", label: "All records" },
];

const TAB_SUBTITLE: Record<PaymentsTab, string> = {
  money: "Real and by-hand payments are counted in the totals, test ones are not",
  cardTrials: "Added a card, nothing charged yet. Stripe charges it when the trial ends",
  all: "Every plan an account has ever been given, free starts and bonus days included",
};

/** What a zero-amount row is; null for real money. */
function grantTag(row: ExtPayment) {
  if (isCardTrial(row)) return <Tag color="blue">card trial</Tag>;
  if (row.kind === "trial") return <Tag color="purple">trial</Tag>;
  if (row.kind === "free") return <Tag color="green">free</Tag>;
  return null;
}

function trialEnd(row: ExtPayment) {
  const left = daysUntil(row.appliedPlanExpiresAt);
  if (left === null) return "—";
  return (
    <Space size={6}>
      <span>{formatDayTime(row.appliedPlanExpiresAt)}</span>
      {left <= 0 ? (
        <Tag>ended</Tag>
      ) : (
        <Tag color={left <= 3 ? "orange" : "blue"}>
          {left === 1 ? "1 day left" : `${left} days left`}
        </Tag>
      )}
    </Space>
  );
}

export function PaymentsPage() {
  const { message, modal } = App.useApp();
  const plans = usePlansStore((s) => s.plans);
  const { devMode } = useServerInfo();
  const v3 = useIsV3();
  const [tab, setTab] = useState<PaymentsTab>("money");
  const [status, setStatus] = useState<PaymentStatus | undefined>();
  const [plan, setPlan] = useState<string | undefined>();
  const [email, setEmail] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(v3 ? 50 : 20);
  const [createOpen, setCreateOpen] = useState(false);

  const debouncedEmail = useDebouncedValue(email);
  // The tabs are part of the v3 look; the older skins list every row.
  const view = v3 && tab !== "all" ? tab : undefined;

  const fetcher = useCallback(
    () =>
      listPayments({
        skip: (page - 1) * pageSize,
        limit: pageSize,
        view,
        status,
        plan,
        email: debouncedEmail.trim() || undefined,
      }),
    [debouncedEmail, page, pageSize, plan, status, view],
  );

  const { items, total, loading, reload } = useListRequest<ExtPayment>(fetcher);

  async function changeStatus(row: ExtPayment, next: PaymentStatus) {
    try {
      await updatePaymentStatus(row.id, next);
      void message.success(`Marked ${next}`);
      // The plan on the account moves with the status, so the whole page is
      // refetched rather than patched — a neighbouring row may be affected too.
      void reload();
    } catch (err) {
      void message.error(extractApiError(err));
    }
  }

  // The full timestamp wraps to a second line at the v3 text size.
  const showDate = v3 ? formatDayTime : formatDate;

  function confirmRefund(row: ExtPayment) {
    modal.confirm({
      title: "Mark as refunded?",
      content: (
        <>
          {formatMoney(row.amount, row.currency)} · {row.plan} ·{" "}
          {row.userEmail ?? row.userId}
          <br />
          It leaves the totals, and if the account&apos;s plan came from it, the
          account goes back to its previous plan. This cannot be undone here.
          {row.stripeInvoiceId ? (
            <>
              <br />
              <b>No money is sent back.</b> Refund it in Stripe too.
            </>
          ) : null}
        </>
      ),
      okText: "Mark refunded",
      onOk: () => changeStatus(row, "refunded"),
    });
  }

  function confirmDelete(row: ExtPayment) {
    modal.confirm({
      title: "Delete payment?",
      content:
        v3 && row.canDelete ? (
          <>
            {formatMoney(row.amount, row.currency)} · {row.plan} ·{" "}
            {row.userEmail ?? row.userId}
            <br />
            {row.status === "paid"
              ? "It is erased for good. If the account's plan came from it, the account goes back to its previous plan."
              : "It is erased for good. The account's plan does not change."}
          </>
        ) : (
          "A paid payment also reverts the account to its previous plan. " +
          "Refund instead if you want to keep the record."
        ),
      okText: v3 ? "Delete" : undefined,
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deletePayment(row.id);
          void message.success("Deleted");
          void reload();
        } catch (err) {
          void message.error(extractApiError(err));
        }
      },
    });
  }

  const allColumns: ColumnsType<ExtPayment> = [
    {
      title: "User",
      ellipsis: true,
      width: 220,
      render: (_, row) => row.userEmail ?? row.userId,
    },
    {
      title: "Amount",
      key: "amount",
      width: 90,
      render: (_, row) => formatMoney(row.amount, row.currency),
    },
    {
      title: "Plan",
      width: 130,
      render: (_, row) => (
        <Space size={4} wrap>
          <Tag color="cyan">{row.plan}</Tag>
          {view === "cardTrials" ? null : grantTag(row)}
        </Space>
      ),
    },
    {
      title: "Status",
      key: "status",
      width: v3 ? 170 : 100,
      render: (_, row) =>
        // "paid" on a row nobody paid for reads as money that came in.
        v3 && row.amount === 0 && row.status === "paid" ? (
          <Tag>no charge</Tag>
        ) : (
          <>
            <Tag
              color={paymentStatusColor(row.status)}
              title={row.status === "failed" ? (row.note ?? undefined) : undefined}
            >
              {row.status}
            </Tag>
            {v3 && row.status === "failed" && row.note ? (
              <div className="cell-sub" style={{ whiteSpace: "normal" }}>
                {row.note}
              </div>
            ) : null}
          </>
        ),
    },
    ...(v3
      ? [
          {
            title: "Source",
            key: "source",
            width: 100,
            render: (_: unknown, row: ExtPayment) => (
              <PaymentSourceTag row={row} />
            ),
          },
        ]
      : []),
    {
      title: view === "cardTrials" ? "Trial ends" : "Grants until",
      key: "until",
      width: view === "cardTrials" ? 230 : 150,
      render: (_, row) =>
        view === "cardTrials"
          ? trialEnd(row)
          : showDate(row.appliedPlanExpiresAt),
    },
    {
      title: view === "cardTrials" ? "Card added" : "Created",
      dataIndex: "createdAt",
      width: 150,
      render: showDate,
    },
    {
      title: "",
      key: "actions",
      width: v3 && !devMode ? 150 : 180,
      render: (_, row) =>
        !devMode && v3 && (row.canDelete || row.canRefund) ? (
          <Space size={4}>
            {row.canRefund ? (
              <Button size="small" onClick={() => confirmRefund(row)}>
                Refund
              </Button>
            ) : null}
            {row.canDelete ? (
              <Button size="small" danger onClick={() => confirmDelete(row)}>
                Delete
              </Button>
            ) : null}
          </Space>
        ) : !devMode ? (
          // The server refuses these outside development — development runs
          // against the production database, so a stray click here would
          // rewrite a real customer's billing record.
          <Tooltip title="Editing payments is disabled on the live server. Refunds belong in the Stripe dashboard.">
            <span style={{ color: "#999" }}>Read-only</span>
          </Tooltip>
        ) : (
          <Space size={4} wrap>
            {/* A declined Stripe charge is settled by Stripe, never by hand. */}
            {row.status !== "paid" &&
              !(row.status === "failed" && row.stripeInvoiceId) && (
              <Tooltip title="Apply this plan to the account now">
                <Button
                  size="small"
                  onClick={() => void changeStatus(row, "paid")}
                >
                  Mark paid
                </Button>
              </Tooltip>
            )}
            {row.status === "paid" && (
              <Tooltip title="Put the account back on its previous plan">
                <Button
                  size="small"
                  onClick={() =>
                    modal.confirm({
                      title: "Refund this payment?",
                      content:
                        "The account returns to the plan it had before this payment.",
                      okText: "Refund",
                      onOk: () => changeStatus(row, "refunded"),
                    })
                  }
                >
                  Refund
                </Button>
              </Tooltip>
            )}
            <Button
              size="small"
              danger
              onClick={() => confirmDelete(row)}
            >
              Delete
            </Button>
          </Space>
        ),
    },
  ];
  // Every card trial is a zero-amount row, so neither column would say anything.
  const columns =
    view === "cardTrials"
      ? allColumns.filter((c) => c.key !== "amount" && c.key !== "status")
      : allColumns;

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle={
          v3
            ? TAB_SUBTITLE[tab]
            : "Every plan an account has ever been given, and what it cost"
        }
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => void reload()}>
              Refresh
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreateOpen(true)}
            >
              New payment
            </Button>
          </Space>
        }
      />

      <div className="panel-card">
        <Space wrap style={{ marginBottom: 16 }}>
          {v3 ? (
            <Segmented<PaymentsTab>
              value={tab}
              options={TABS}
              onChange={(next) => {
                setPage(1);
                setStatus(undefined);
                setTab(next);
              }}
            />
          ) : null}
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search by account email"
            value={email}
            onChange={(e) => {
              setPage(1);
              setEmail(e.target.value);
            }}
            style={{ width: 260 }}
          />
          <Select
            allowClear
            placeholder="Status"
            style={{
              width: 150,
              display: view === "cardTrials" ? "none" : undefined,
            }}
            value={status}
            onChange={(value) => {
              setPage(1);
              setStatus(value);
            }}
            options={[
              { value: "pending", label: "Pending" },
              { value: "paid", label: "Paid" },
              { value: "failed", label: "Failed" },
              { value: "refunded", label: "Refunded" },
            ]}
          />
          <Select
            allowClear
            placeholder="Plan"
            style={{ width: 170 }}
            value={plan}
            onChange={(value) => {
              setPage(1);
              setPlan(value);
            }}
            options={plans.map((row) => ({
              value: row.code,
              label: row.name,
            }))}
          />
        </Space>

        <Table
          className="admin-table"
          size="small"
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={items}
          tableLayout="fixed"
          scroll={items.length ? { x: 1000 } : undefined}
          pagination={{
            current: page,
            pageSize,
            total,
            size: "small",
            showSizeChanger: true,
            showTotal: (count) =>
              view === "cardTrials"
                ? `${count} card trials`
                : `${count} ${v3 && tab === "all" ? "records" : "payments"}`,
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setPageSize(nextSize);
            },
          }}
        />
      </div>

      <GrantPlanModal
        open={createOpen}
        user={null}
        onClose={() => setCreateOpen(false)}
        onDone={() => void reload()}
      />
    </div>
  );
}

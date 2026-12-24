'use client';

import React, { FC, useCallback, useState } from 'react';
import useSWR from 'swr';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { Button } from '@gitroom/react/form/button';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

interface PerSocial {
  provider: string;
  count: number;
}

interface StatsBlock {
  total: number;
  perSocial: PerSocial[];
}

interface StatsResponse {
  from: string;
  to: string;
  errors: StatsBlock;
  posts: StatsBlock;
  connected: StatsBlock;
  publishingAccounts?: StatsBlock;
  scheduledAccounts?: StatsBlock;
  publishingChannels?: StatsBlock;
  scheduledChannels?: StatsBlock;
  activeOrgsBySource?: StatsBlock;
  connectedClients?: StatsBlock;
}

const isoDaysAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

const today = () => new Date().toISOString().slice(0, 10);

const startOfWeek = () => {
  const d = new Date();
  // ISO week: Monday = 0
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
};

const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().slice(0, 10);
};

const PRESETS: {
  key: string;
  label: string;
  range: () => { from: string; to: string };
}[] = [
  {
    key: 'admin_preset_today',
    label: 'Today',
    range: () => ({ from: today(), to: today() }),
  },
  {
    key: 'admin_preset_this_week',
    label: 'This week',
    range: () => ({ from: startOfWeek(), to: today() }),
  },
  {
    key: 'admin_preset_this_month',
    label: 'This month',
    range: () => ({ from: startOfMonth(), to: today() }),
  },
  {
    key: 'admin_preset_last_7_days',
    label: 'Last 7 days',
    range: () => ({ from: isoDaysAgo(7), to: today() }),
  },
  {
    key: 'admin_preset_last_30_days',
    label: 'Last 30 days',
    range: () => ({ from: isoDaysAgo(30), to: today() }),
  },
];

const useStats = (params: {
  from: string;
  to: string;
  unknownOnly: boolean;
}) => {
  const fetch = useFetch();
  const query = new URLSearchParams({
    from: params.from,
    to: params.to,
    ...(params.unknownOnly ? { unknownOnly: 'true' } : {}),
  });
  const key = `/admin/stats?${query.toString()}`;
  return useSWR<StatsResponse>(
    key,
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to load stats');
      }
      return res.json();
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
};

const SummaryCard: FC<{ label: string; value: number }> = ({
  label,
  value,
}) => (
  <div className="border border-newTableBorder rounded-[10px] p-[16px] bg-newBgColor flex flex-col gap-[6px]">
    <div className="text-[13px] font-[500] text-textItemBlur">{label}</div>
    <div className="text-[28px] leading-[1.2] font-[600] text-newTextColor tabular-nums">
      {value.toLocaleString()}
    </div>
  </div>
);

const PerSocialTable: FC<{
  title: string;
  countLabel: string;
  emptyLabel: string;
  block: StatsBlock;
}> = ({ title, countLabel, emptyLabel, block }) => (
  <div className="border border-newTableBorder rounded-[10px] overflow-hidden bg-newBgColorInner">
    <table className="w-full text-[13px] border-collapse">
      <thead>
        <tr className="bg-newTableHeader text-newTableText text-[12px] font-[600] border-b border-newTableBorder">
          <th className="text-start font-[600] px-[14px] py-[10px]">{title}</th>
          <th className="text-end font-[600] px-[14px] py-[10px] w-[100px]">
            {countLabel}
          </th>
        </tr>
      </thead>
      <tbody>
        {block.perSocial.length === 0 ? (
          <tr>
            <td
              colSpan={2}
              className="px-[14px] py-[14px] text-[13px] text-textItemBlur"
            >
              {emptyLabel}
            </td>
          </tr>
        ) : (
          block.perSocial.map((row) => (
            <tr
              key={row.provider}
              className="border-b border-newTableBorder last:border-b-0 hover:bg-boxHover transition-colors"
            >
              <td className="px-[14px] py-[10px] capitalize text-newTextColor">
                {row.provider}
              </td>
              <td className="px-[14px] py-[10px] text-end tabular-nums font-[500] text-newTextColor">
                {row.count.toLocaleString()}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

export const AdminStatsComponent: FC = () => {
  const user = useUser();
  const t = useT();

  const [fromInput, setFromInput] = useState(today());
  const [toInput, setToInput] = useState(today());
  const [range, setRange] = useState({ from: today(), to: today() });
  const [unknownOnly, setUnknownOnly] = useState(false);

  const { data, isLoading, error } = useStats({ ...range, unknownOnly });

  const applyRange = useCallback((next: { from: string; to: string }) => {
    setFromInput(next.from);
    setToInput(next.to);
    setRange(next);
  }, []);

  if (!user?.isSuperAdmin) {
    return (
      <div className="text-newTextColor p-[20px]">
        {t('admin_no_access', 'You do not have access to this page.')}
      </div>
    );
  }

  const countLabel = t('admin_count', 'Count');
  const emptyLabel = t('admin_no_data_for_range', 'No data for this date range.');

  return (
    <div className="flex flex-col gap-[20px] text-newTextColor">
      <div className="flex flex-wrap items-center justify-between gap-[8px]">
        <h2 className="text-[20px] font-[600]">
          {t('admin_stats_title', 'Usage stats')}
        </h2>
        {data && (
          <div className="text-[13px] text-textItemBlur">
            {new Date(data.from).toLocaleDateString()} —{' '}
            {new Date(data.to).toLocaleDateString()}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-[8px]">
        {PRESETS.map((preset) => {
          const next = preset.range();
          const active = range.from === next.from && range.to === next.to;
          return (
            <button
              key={preset.key}
              type="button"
              aria-pressed={active}
              onClick={() => applyRange(next)}
              className={`h-[36px] px-[14px] rounded-[8px] text-[13px] border cursor-pointer whitespace-nowrap transition-colors ${
                active
                  ? 'bg-boxFocused text-textItemFocused border-newTableBorder font-[600]'
                  : 'bg-newBgColorInner text-textItemBlur border-newTableBorder hover:bg-boxHover hover:text-newTextColor font-[500]'
              }`}
            >
              {t(preset.key, preset.label)}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-[12px] items-end bg-newBgColor border border-newTableBorder rounded-[10px] p-[16px]">
        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="admin-stats-from"
            className="text-[12px] font-[500] text-textItemBlur"
          >
            {t('admin_from', 'From')}
          </label>
          <input
            id="admin-stats-from"
            type="date"
            value={fromInput}
            max={toInput}
            onChange={(e) => setFromInput(e.target.value)}
            className="bg-newBgColorInner h-[40px] border border-newTableBorder rounded-[8px] px-[12px] text-[14px] text-newTextColor"
          />
        </div>
        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="admin-stats-to"
            className="text-[12px] font-[500] text-textItemBlur"
          >
            {t('admin_to', 'To')}
          </label>
          <input
            id="admin-stats-to"
            type="date"
            value={toInput}
            min={fromInput}
            max={today()}
            onChange={(e) => setToInput(e.target.value)}
            className="bg-newBgColorInner h-[40px] border border-newTableBorder rounded-[8px] px-[12px] text-[14px] text-newTextColor"
          />
        </div>
        <Button
          className="rounded-[8px] text-[14px] font-[500]"
          onClick={() => setRange({ from: fromInput, to: toInput })}
          disabled={!fromInput || !toInput || fromInput > toInput}
        >
          {t('apply', 'Apply')}
        </Button>

        <label
          className="flex items-center gap-[8px] text-[13px] text-newTextColor cursor-pointer h-[40px] px-[4px]"
          title={t(
            'admin_unknown_errors_tooltip',
            'Only count errors whose message matches "Unknown Error" (affects error stats only).'
          )}
        >
          <input
            type="checkbox"
            checked={unknownOnly}
            onChange={(e) => setUnknownOnly(e.target.checked)}
          />
          {t('admin_unknown_errors_only', 'Unknown errors only')}
        </label>
      </div>

      {isLoading ? (
        <LoadingComponent />
      ) : error || !data ? (
        <div className="border border-newTableBorder rounded-[10px] bg-newBgColor p-[20px] text-[14px] text-red-500">
          {t('admin_stats_load_failed', 'Could not load stats.')}
        </div>
      ) : (
        <div className="flex flex-col gap-[20px]">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] mobile:grid-cols-1 gap-[12px]">
            <SummaryCard
              label={t('admin_stats_posts_published', 'Posts published')}
              value={data.posts.total}
            />
            <SummaryCard
              label={t('admin_stats_connected_accounts', 'Connected accounts')}
              value={data.connected.total}
            />
            <SummaryCard
              label={
                unknownOnly
                  ? t('admin_stats_unknown_errors', 'Unknown errors')
                  : t('admin_stats_total_errors', 'Total errors')
              }
              value={data.errors.total}
            />
            {data.publishingChannels && (
              <SummaryCard
                label={t(
                  'admin_stats_publishing_channels',
                  'Active channels (published)'
                )}
                value={data.publishingChannels.total}
              />
            )}
            {data.scheduledChannels && (
              <SummaryCard
                label={t(
                  'admin_stats_scheduled_channels',
                  'Active channels (scheduled)'
                )}
                value={data.scheduledChannels.total}
              />
            )}
            {data.publishingAccounts && (
              <SummaryCard
                label={t(
                  'admin_stats_publishing_users',
                  'Active users (published)'
                )}
                value={data.publishingAccounts.total}
              />
            )}
            {data.scheduledAccounts && (
              <SummaryCard
                label={t(
                  'admin_stats_scheduled_users',
                  'Active users (scheduled)'
                )}
                value={data.scheduledAccounts.total}
              />
            )}
            {data.activeOrgsBySource && (
              <SummaryCard
                label={t(
                  'admin_stats_active_users',
                  'Active users (all sources)'
                )}
                value={data.activeOrgsBySource.total}
              />
            )}
            {data.connectedClients && (
              <SummaryCard
                label={t('admin_stats_connected_clients', 'Connected clients')}
                value={data.connectedClients.total}
              />
            )}
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] mobile:grid-cols-1 gap-[16px] items-start">
            <PerSocialTable
              title={t('admin_stats_posts_by_platform', 'Posts by platform')}
              countLabel={countLabel}
              emptyLabel={emptyLabel}
              block={data.posts}
            />
            <PerSocialTable
              title={t(
                'admin_stats_accounts_by_platform',
                'Connected accounts by platform'
              )}
              countLabel={countLabel}
              emptyLabel={emptyLabel}
              block={data.connected}
            />
            <PerSocialTable
              title={
                unknownOnly
                  ? t(
                      'admin_stats_unknown_errors_by_platform',
                      'Unknown errors by platform'
                    )
                  : t('admin_stats_errors_by_platform', 'Errors by platform')
              }
              countLabel={countLabel}
              emptyLabel={emptyLabel}
              block={data.errors}
            />
            {data.publishingChannels && (
              <PerSocialTable
                title={t(
                  'admin_stats_published_channels_by_platform',
                  'Published channels by platform'
                )}
                countLabel={countLabel}
                emptyLabel={emptyLabel}
                block={data.publishingChannels}
              />
            )}
            {data.scheduledChannels && (
              <PerSocialTable
                title={t(
                  'admin_stats_scheduled_channels_by_platform',
                  'Scheduled channels by platform'
                )}
                countLabel={countLabel}
                emptyLabel={emptyLabel}
                block={data.scheduledChannels}
              />
            )}
            {data.publishingAccounts && (
              <PerSocialTable
                title={t(
                  'admin_stats_published_users_by_platform',
                  'Published users by platform'
                )}
                countLabel={countLabel}
                emptyLabel={emptyLabel}
                block={data.publishingAccounts}
              />
            )}
            {data.scheduledAccounts && (
              <PerSocialTable
                title={t(
                  'admin_stats_scheduled_users_by_platform',
                  'Scheduled users by platform'
                )}
                countLabel={countLabel}
                emptyLabel={emptyLabel}
                block={data.scheduledAccounts}
              />
            )}
            {data.activeOrgsBySource && (
              <PerSocialTable
                title={t(
                  'admin_stats_active_users_by_source',
                  'Active users by source'
                )}
                countLabel={countLabel}
                emptyLabel={emptyLabel}
                block={data.activeOrgsBySource}
              />
            )}
            {data.connectedClients && (
              <PerSocialTable
                title={t(
                  'admin_stats_clients_by_name',
                  'Connected clients by name'
                )}
                countLabel={countLabel}
                emptyLabel={emptyLabel}
                block={data.connectedClients}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

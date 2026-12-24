'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import copy from 'copy-to-clipboard';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { Button } from '@gitroom/react/form/button';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

interface ErrorRow {
  id: string;
  message: string;
  body: string;
  platform: string;
  postId: string;
  createdAt: string;
  organization: {
    id: string;
    name: string;
    users: { user: { id: string; email: string; name: string | null } }[];
  };
  post: { id: string; content: string | null };
}

interface ErrorsResponse {
  items: ErrorRow[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

const safeParse = (value: string) => {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const ErrorDetailsModal: FC<{ row: ErrorRow }> = ({ row }) => {
  const modal = useModals();
  const toaster = useToaster();
  const t = useT();
  const parsedMessage = useMemo(() => safeParse(row.message), [row.message]);
  const parsedBody = useMemo(() => safeParse(row.body), [row.body]);

  const copyAll = useCallback(() => {
    copy(
      JSON.stringify(
        { message: parsedMessage, body: parsedBody, meta: row },
        null,
        2
      )
    );
    toaster.show(
      t('admin_debug_copied', 'Debug info copied to clipboard'),
      'success'
    );
  }, [parsedMessage, parsedBody, row, toaster, t]);

  return (
    <div className="rounded-[10px] border border-newTableBorder bg-newBgColorInner px-[20px] pb-[20px] relative w-full max-h-[80vh] overflow-auto text-newTextColor">
      <div className="sticky top-0 bg-newBgColorInner py-[16px] flex items-center justify-between gap-[12px] z-10 border-b border-newTableBorder mb-[16px]">
        <div className="text-[16px] font-[600]">
          {t('admin_error_details', 'Error details')}
        </div>
        <div className="flex gap-[8px] items-center">
          <Button
            className="rounded-[8px] text-[13px] font-[500]"
            onClick={copyAll}
          >
            {t('admin_copy_debug_info', 'Copy debug info')}
          </Button>
          <button
            className="outline-none w-[32px] h-[32px] flex items-center justify-center text-textItemBlur hover:text-newTextColor hover:bg-boxHover cursor-pointer rounded-[8px] transition-colors"
            type="button"
            aria-label={t('close', 'Close')}
            onClick={() => modal.closeAll()}
          >
            <svg
              viewBox="0 0 15 15"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
            >
              <path
                d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                fill="currentColor"
                fillRule="evenodd"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 mobile:grid-cols-1 gap-[12px] text-[13px] mb-[16px] p-[14px] rounded-[8px] bg-newBgColor border border-newTableBorder">
        <div>
          <div className="text-[12px] text-textItemBlur">
            {t('platform', 'Platform')}
          </div>
          <div className="font-[500] capitalize">{row.platform}</div>
        </div>
        <div>
          <div className="text-[12px] text-textItemBlur">
            {t('admin_created', 'Created')}
          </div>
          <div>{new Date(row.createdAt).toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[12px] text-textItemBlur">
            {t('organization', 'Organization')}
          </div>
          <div>
            {row.organization?.name}{' '}
            <span className="text-textItemBlur">({row.organization?.id})</span>
          </div>
        </div>
        <div>
          <div className="text-[12px] text-textItemBlur">
            {t('admin_users', 'Users')}
          </div>
          <div className="break-all">
            {row.organization?.users
              ?.map((u) => u.user?.email)
              .filter(Boolean)
              .join(', ') || '—'}
          </div>
        </div>
        <div className="col-span-2 mobile:col-span-1">
          <div className="text-[12px] text-textItemBlur">
            {t('admin_post_id', 'Post ID')}
          </div>
          <div className="font-mono text-[12px]">{row.postId}</div>
        </div>
      </div>

      <div className="text-[13px] font-[600] mb-[6px]">
        {t('admin_error_message', 'Message')}
      </div>
      <pre className="text-[12px] bg-newBgColor border border-newTableBorder p-[12px] rounded-[8px] overflow-auto max-h-[40vh] whitespace-pre-wrap break-all">
        {typeof parsedMessage === 'string'
          ? parsedMessage
          : JSON.stringify(parsedMessage, null, 2)}
      </pre>

      <div className="text-[13px] font-[600] mb-[6px] mt-[14px]">
        {t('admin_error_body', 'Request body')}
      </div>
      <pre className="text-[12px] bg-newBgColor border border-newTableBorder p-[12px] rounded-[8px] overflow-auto max-h-[40vh] whitespace-pre-wrap break-all">
        {typeof parsedBody === 'string'
          ? parsedBody
          : JSON.stringify(parsedBody, null, 2)}
      </pre>
    </div>
  );
};

const usePlatformsList = () => {
  const fetch = useFetch();
  return useSWR<string[]>('/admin/errors/platforms', async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) return [];
    return res.json();
  });
};

const useErrorsList = (params: {
  page: number;
  limit: number;
  platform: string;
  email: string;
  unknownFirst: boolean;
}) => {
  const fetch = useFetch();
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    ...(params.platform ? { platform: params.platform } : {}),
    ...(params.email ? { email: params.email } : {}),
    unknownFirst: params.unknownFirst ? 'true' : 'false',
  });
  const key = `/admin/errors?${query.toString()}`;
  return useSWR<ErrorsResponse>(key, async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Failed to load errors');
    }
    return res.json();
  });
};

export const AdminErrorsComponent: FC = () => {
  const user = useUser();
  const modal = useModals();
  const toaster = useToaster();
  const t = useT();

  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [platform, setPlatform] = useState('');
  const [email, setEmail] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [unknownFirst, setUnknownFirst] = useState(true);

  const { data: platforms } = usePlatformsList();
  const { data, isLoading, error } = useErrorsList({
    page,
    limit,
    platform,
    email,
    unknownFirst,
  });

  const onApplyEmail = useCallback(() => {
    setPage(0);
    setEmail(emailInput.trim());
  }, [emailInput]);

  const onClear = useCallback(() => {
    setPage(0);
    setEmail('');
    setEmailInput('');
    setPlatform('');
  }, []);

  const openDetails = useCallback(
    (row: ErrorRow) => {
      modal.openModal({
        closeOnClickOutside: true,
        withCloseButton: false,
        classNames: {
          modal: 'w-[100%] max-w-[1100px] text-textColor',
        },
        children: <ErrorDetailsModal row={row} />,
      });
    },
    [modal]
  );

  const copyRow = useCallback(
    (row: ErrorRow) => {
      copy(
        JSON.stringify(
          { message: safeParse(row.message), body: safeParse(row.body), meta: row },
          null,
          2
        )
      );
      toaster.show(
        t('admin_debug_copied', 'Debug info copied to clipboard'),
        'success'
      );
    },
    [toaster, t]
  );

  if (!user?.isSuperAdmin) {
    return (
      <div className="text-newTextColor p-[20px]">
        {t('admin_no_access', 'You do not have access to this page.')}
      </div>
    );
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;

  return (
    <div className="flex flex-col gap-[20px] text-newTextColor">
      <div className="flex flex-wrap items-center justify-between gap-[8px]">
        <h2 className="text-[20px] font-[600]">
          {t('admin_errors_title', 'Publishing errors')}
        </h2>
        <div className="text-[13px] text-textItemBlur tabular-nums">
          {data
            ? `${data.total.toLocaleString()} ${t('admin_total', 'total')}`
            : ''}
        </div>
      </div>

      <div className="flex flex-wrap gap-[12px] items-end bg-newBgColor border border-newTableBorder rounded-[10px] p-[16px]">
        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="admin-errors-platform"
            className="text-[12px] font-[500] text-textItemBlur"
          >
            {t('platform', 'Platform')}
          </label>
          <select
            id="admin-errors-platform"
            value={platform}
            onChange={(e) => {
              setPage(0);
              setPlatform(e.target.value);
            }}
            className="bg-newBgColorInner h-[40px] border border-newTableBorder rounded-[8px] px-[12px] text-[14px] text-newTextColor min-w-[180px]"
          >
            <option value="">
              {t('admin_all_platforms', 'All platforms')}
            </option>
            {(platforms || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="admin-errors-email"
            className="text-[12px] font-[500] text-textItemBlur"
          >
            {t('admin_email_contains', 'Email contains')}
          </label>
          <div className="flex gap-[8px]">
            <input
              id="admin-errors-email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onApplyEmail();
              }}
              placeholder={t('admin_email_placeholder', 'user@example.com')}
              className="bg-newBgColorInner h-[40px] border border-newTableBorder rounded-[8px] px-[12px] text-[14px] text-newTextColor placeholder:text-textItemBlur min-w-[240px] mobile:min-w-0 mobile:flex-1"
            />
            <Button
              className="rounded-[8px] text-[14px] font-[500]"
              onClick={onApplyEmail}
            >
              {t('apply', 'Apply')}
            </Button>
          </div>
        </div>

        <label className="flex items-center gap-[8px] text-[13px] text-newTextColor cursor-pointer h-[40px] px-[4px]">
          <input
            type="checkbox"
            checked={unknownFirst}
            onChange={(e) => {
              setPage(0);
              setUnknownFirst(e.target.checked);
            }}
          />
          {t('admin_unknown_first', 'Unknown errors first')}
        </label>

        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="admin-errors-limit"
            className="text-[12px] font-[500] text-textItemBlur"
          >
            {t('admin_per_page', 'Per page')}
          </label>
          <select
            id="admin-errors-limit"
            value={limit}
            onChange={(e) => {
              setPage(0);
              setLimit(parseInt(e.target.value, 10));
            }}
            className="bg-newBgColorInner h-[40px] border border-newTableBorder rounded-[8px] px-[12px] text-[14px] text-newTextColor"
          >
            {[10, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onClear}
          className="h-[40px] px-[16px] rounded-[8px] bg-btnSimple text-btnText hover:bg-boxHover text-[14px] font-[500] transition-colors cursor-pointer"
        >
          {t('admin_clear_filters', 'Clear filters')}
        </button>
      </div>

      {isLoading ? (
        <LoadingComponent />
      ) : error ? (
        <div className="border border-newTableBorder rounded-[10px] bg-newBgColor p-[20px] text-[14px] text-red-500">
          {t('admin_errors_load_failed', 'Could not load errors.')}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="border border-newTableBorder rounded-[10px] bg-newBgColor p-[24px] text-center text-[14px] text-textItemBlur">
          {t('admin_no_errors_found', 'No errors found.')}
        </div>
      ) : (
        <div className="border border-newTableBorder rounded-[10px] overflow-x-auto bg-newBgColorInner">
          <table className="w-full min-w-[780px] text-[13px] border-collapse">
            <thead>
              <tr className="bg-newTableHeader text-newTableText text-[12px] font-[600] border-b border-newTableBorder">
                <th className="text-start font-[600] px-[14px] py-[10px] w-[170px]">
                  {t('admin_created', 'Created')}
                </th>
                <th className="text-start font-[600] px-[14px] py-[10px] w-[120px]">
                  {t('platform', 'Platform')}
                </th>
                <th className="text-start font-[600] px-[14px] py-[10px] w-[220px]">
                  {t('admin_user_org', 'User and workspace')}
                </th>
                <th className="text-start font-[600] px-[14px] py-[10px]">
                  {t('admin_error_message', 'Message')}
                </th>
                <th className="text-end font-[600] px-[14px] py-[10px] w-[160px]">
                  {t('actions', 'Actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => {
                const isUnknown = (row.message || '').includes('Unknown Error');
                const emails =
                  row.organization?.users
                    ?.map((u) => u.user?.email)
                    .filter(Boolean)
                    .join(', ') || '—';
                const preview =
                  (row.message || '').length > 280
                    ? row.message.slice(0, 280) + '…'
                    : row.message;
                return (
                  <tr
                    key={row.id}
                    className="border-b border-newTableBorder last:border-b-0 hover:bg-boxHover transition-colors align-top"
                  >
                    <td className="px-[14px] py-[12px] text-newTextColor whitespace-nowrap tabular-nums">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-[14px] py-[12px]">
                      <span
                        className={
                          isUnknown
                            ? 'text-red-500 font-[600] capitalize'
                            : 'text-newTextColor font-[500] capitalize'
                        }
                      >
                        {row.platform}
                      </span>
                    </td>
                    <td className="px-[14px] py-[12px] break-all">
                      <div className="text-newTextColor">{emails}</div>
                      <div className="text-textItemBlur text-[12px]">
                        {row.organization?.name}
                      </div>
                    </td>
                    <td className="px-[14px] py-[12px] break-all whitespace-pre-wrap font-mono text-[12px] text-newTextColor">
                      {preview}
                    </td>
                    <td className="px-[14px] py-[12px]">
                      <div className="flex gap-[8px] justify-end">
                        <button
                          type="button"
                          onClick={() => openDetails(row)}
                          className="h-[32px] px-[12px] rounded-[6px] bg-btnSimple text-btnText hover:bg-boxFocused hover:text-textItemFocused text-[13px] font-[500] transition-colors cursor-pointer"
                        >
                          {t('admin_view', 'View')}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyRow(row)}
                          className="h-[32px] px-[12px] rounded-[6px] bg-btnSimple text-btnText hover:bg-boxFocused hover:text-textItemFocused text-[13px] font-[500] transition-colors cursor-pointer"
                        >
                          {t('copy', 'Copy')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-[12px]">
        <div className="text-[13px] text-textItemBlur tabular-nums">
          {t('page', 'Page')} {page + 1} {t('of', 'of')} {totalPages}
        </div>
        <div className="flex gap-[8px]">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="h-[36px] px-[14px] rounded-[8px] border border-newTableBorder bg-newBgColorInner text-newTextColor hover:bg-boxHover disabled:opacity-40 disabled:pointer-events-none text-[13px] font-[500] transition-colors cursor-pointer"
          >
            {t('previous', 'Previous')}
          </button>
          <button
            type="button"
            disabled={!data?.hasMore}
            onClick={() => setPage((p) => p + 1)}
            className="h-[36px] px-[14px] rounded-[8px] border border-newTableBorder bg-newBgColorInner text-newTextColor hover:bg-boxHover disabled:opacity-40 disabled:pointer-events-none text-[13px] font-[500] transition-colors cursor-pointer"
          >
            {t('next', 'Next')}
          </button>
        </div>
      </div>
    </div>
  );
};

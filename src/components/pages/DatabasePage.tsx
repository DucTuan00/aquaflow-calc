// C.0 Database: các bảng tra đang dùng, chỉ xem.
import { DatabaseFilled } from '@ant-design/icons';
import { Descriptions, Table, Tabs } from 'antd';
import {
  A_BY_RATE,
  BETA_MAX,
  DATABASE_META,
  DRAIN_TABLE,
  DRAIN_UNITS,
  K_ABOVE_LAST,
  K_BY_LOAD,
  METER_LIMITS,
  METER_RESISTANCE,
  PPR_PIPES,
  STORM_CAPACITY,
  SUPPLY_EQUIVALENTS,
} from '../../engine/lookupTables';
import { DRAIN_FIXTURE_LABELS, FIXTURE_LABELS } from '../../constants/defaults';
import type { DrainFixture, Fixture } from '../../types/waterSystem';
import { Panel } from '../simple/Panel';

const number = (value: number | string | null) => (value === null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: 6 }));

function Lookup({ columns, rows }: { columns: string[]; rows: (string | number | null)[][] }) {
  return (
    <Table
      size="small"
      bordered
      pagination={false}
      scroll={{ x: 'max-content', y: '60vh' }}
      rowKey="key"
      columns={columns.map((title, i) => ({
        title,
        dataIndex: ['cells', i],
        align: 'right' as const,
        render: (value: string | number | null) => number(value),
      }))}
      dataSource={rows.map((cells, key) => ({ key, cells }))}
    />
  );
}

export function DatabasePage() {
  const tabs: [string, string, string[], (string | number | null)[][]][] = [
    ['ppr', 'Ống PPR', ['Tên ống', 'D ngoài (mm)', 'PN', 'Bề dày (mm)', 'D trong (mm)'], PPR_PIPES.map((p) => [p.name, p.outside, p.pn, p.thickness, p.inside])],
    ['supply', 'Đương lượng cấp', ['Thiết bị', 'Đương lượng'], (Object.keys(SUPPLY_EQUIVALENTS) as Fixture[]).map((f) => [FIXTURE_LABELS[f], SUPPLY_EQUIVALENTS[f]])],
    ['a', 'Trị số a', ['Định mức (l/người.ngày)', 'a'], A_BY_RATE.map((r) => [r.rate, r.a])],
    ['k', 'Hệ số K', ['Tổng đương lượng đến', 'K'], [...K_BY_LOAD.map((r) => [r.maxLoad, r.k]), ['Lớn hơn', K_ABOVE_LAST]]],
    ['beta', 'βmax theo dân số', ['Số dân (nghìn người)', 'βmax'], BETA_MAX.map((r) => [r.thousandPeople, r.betaMax])],
    ['drainUnit', 'Đương lượng thoát', ['Thiết bị', 'Đương lượng'], (Object.keys(DRAIN_UNITS) as DrainFixture[]).map((f) => [DRAIN_FIXTURE_LABELS[f], DRAIN_UNITS[f]])],
    ['drain', 'Bảng 7-5 thoát nước', ['Cỡ ống (mm)', 'Ống đứng', 'Ống ngang', 'Thông hơi'], DRAIN_TABLE.map((r) => [r.size, r.stack, r.horizontal, r.vent])],
    ['meter', 'Đồng hồ: giới hạn', ['Cỡ', 'Lưu lượng đặc trưng', 'Lớn nhất', 'Nhỏ nhất'], METER_LIMITS.map((r) => [r.dn, r.nominal, r.max, r.min])],
    ['resistance', 'Đồng hồ: sức cản', ['Cỡ', 'Sức cản s'], METER_RESISTANCE.map((r) => [r.dn, r.s])],
    ['storm', 'Năng lực thoát mưa (l/s)', ['DN', 'Phễu thu', 'Ống đứng', 'Ống ngang 1%', 'Ống ngang 2%'], STORM_CAPACITY.map((r) => [r.dn, r.funnel, r.stack, r.horizontal1, r.horizontal2])],
  ];

  return (
    <div className="simple-page">
      <Panel icon={<DatabaseFilled />} title="C.0 Database" subtitle="Các bảng tra đang dùng (chỉ xem).">
        <Descriptions
          size="small"
          bordered
          column={{ xs: 1, md: 3 }}
          items={[
            { key: 'version', label: 'Phiên bản', children: DATABASE_META.version },
            { key: 'source', label: 'Nguồn', children: DATABASE_META.source },
            { key: 'date', label: 'Ngày cập nhật', children: new Date(DATABASE_META.updatedAt).toLocaleDateString('vi-VN') },
          ]}
        />
        <Tabs items={tabs.map(([key, label, columns, rows]) => ({ key, label, children: <Lookup columns={columns} rows={rows} /> }))} />
      </Panel>
    </div>
  );
}

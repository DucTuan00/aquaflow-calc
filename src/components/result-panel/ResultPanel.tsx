import { PartitionOutlined, TableOutlined } from '@ant-design/icons';
import { Flex, Tabs, Typography } from 'antd';
import { type ReactNode, useMemo } from 'react';
import { buildResultRows } from '../../engine/calculations';
import type { CalculationResult } from '../../types/waterSystem';
import { KpiCards } from './KpiCards';
import { ResultTable } from './ResultTable';

export type ResultTabKey = 'drawing' | 'table';

interface ResultPanelProps {
  result: CalculationResult;
  activeTab: ResultTabKey;
  onTabChange: (key: ResultTabKey) => void;
  drawing: ReactNode;
}

export function ResultPanel({ result, activeTab, onTabChange, drawing }: ResultPanelProps) {
  const rows = useMemo(() => buildResultRows(result), [result]);

  return (
    <Tabs
      className="result-tabs"
      activeKey={activeTab}
      onChange={(key) => onTabChange(key as ResultTabKey)}
      items={[
        {
          key: 'drawing',
          label: 'Bản vẽ Preview',
          icon: <PartitionOutlined />,
          // Luôn mount để xuất Excel được khi đang ở tab bảng.
          forceRender: true,
          children: drawing,
        },
        {
          key: 'table',
          label: 'Bảng kết quả tính toán',
          icon: <TableOutlined />,
          children: (
            <div className="table-tab">
              <Flex vertical gap={12}>
                <KpiCards result={result} />
                <ResultTable rows={rows} />
                <Typography.Text type="secondary">
                  Công thức và hệ số đang là giả định cho bản demo, cần thay bằng spec chính thức.
                </Typography.Text>
              </Flex>
            </div>
          ),
        },
      ]}
    />
  );
}

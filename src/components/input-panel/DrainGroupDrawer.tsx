// Chỉnh một trục thoát của C.5: tên, loại và các thiết bị.
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Drawer, Flex, Form, Input, Select, Typography } from 'antd';
import { defaultTotalFactor, DRAIN_FIXTURE_LABELS, newDrainItem } from '../../constants/defaults';
import { DRAIN_UNITS } from '../../engine/lookupTables';
import { formatValue } from '../../engine/rows';
import { DRAIN_GROUP_TYPES } from '../../engine/sheets/c5Drainage';
import { useProject } from '../../state/ProjectContext';
import type { DrainFixture, DrainGroupType } from '../../types/waterSystem';
import { FieldError, FieldInput } from './ValueEditor';

const MANUAL = 'manual';

export function DrainGroupDrawer({ groupId, onClose }: { groupId: string | null; onClose: () => void }) {
  const { input, calculation, setValue, update } = useProject();
  const index = input.drainage.groups.findIndex((group) => group.id === groupId);
  const group = input.drainage.groups[index];
  const path = `drainage.groups.${index}`;
  const fixtures = Object.keys(DRAIN_FIXTURE_LABELS) as DrainFixture[];
  /** Ô số lượng trên bảng tính của một thiết bị, để cảnh báo cuộn tới đúng ô. */
  const countKey = (position: number) =>
    calculation.sheets.c5.rows.find((row) => row.path === `${path}.items.${position}.manualCount`)?.key;

  const sources = [
    { value: MANUAL, label: 'Nhập tay' },
    { value: 'TOTAL', label: 'C.4 – Tổng số thiết bị' },
    ...input.cold.routes.map((route) => ({ value: route.id, label: `C.4 – ${route.name}` })),
  ];

  const setType = (type: DrainGroupType) =>
    update((draft) => {
      const target = draft.drainage.groups[index];
      // Hệ số chưa sửa tay thì đổi theo mặc định của loại mới.
      if (target.totalFactor === defaultTotalFactor(target.type)) target.totalFactor = defaultTotalFactor(type);
      target.type = type;
    });

  return (
    <Drawer title={group ? `Trục thoát: ${group.name}` : 'Trục thoát'} open={Boolean(group)} onClose={onClose} width="min(560px, 100vw)" destroyOnHidden>
      {group && (
        <Form layout="vertical" component="div">
          <Form.Item label="Tên trục">
            <Input aria-label="Tên trục" value={group.name} onChange={(e) => setValue(`${path}.name`, e.target.value)} />
          </Form.Item>
          <Form.Item label="Loại ống" help="Chọn cột sức tải tương ứng của bảng 7-5">
            <Select
              aria-label="Loại ống"
              value={group.type}
              options={(Object.keys(DRAIN_GROUP_TYPES) as DrainGroupType[]).map((value) => ({ value, label: DRAIN_GROUP_TYPES[value] }))}
              onChange={setType}
            />
          </Form.Item>

          <Typography.Title level={5}>Thiết bị của trục</Typography.Title>
          {group.items.map((item, position) => (
            <Card key={position} size="small" style={{ marginBottom: 8 }}>
              <Flex gap={8} wrap align="center">
                <Select
                  aria-label={`Thiết bị ${position + 1}`}
                  style={{ width: 130 }}
                  value={item.fixture}
                  options={fixtures.map((value) => ({ value, label: `${DRAIN_FIXTURE_LABELS[value]} (${formatValue(DRAIN_UNITS[value], 2)})` }))}
                  onChange={(value) => setValue(`${path}.items.${position}.fixture`, value)}
                />
                <Select
                  aria-label={`Nguồn số lượng ${position + 1}`}
                  style={{ flex: 1, minWidth: 180 }}
                  value={item.countSource ?? MANUAL}
                  options={sources}
                  onChange={(value) => setValue(`${path}.items.${position}.countSource`, value === MANUAL ? null : value)}
                />
                {item.countSource === null && (
                  <div style={{ width: 100 }} data-row={countKey(position)}>
                    <FieldInput path={`${path}.items.${position}.manualCount`} label={`Số lượng ${position + 1}`} missing />
                  </div>
                )}
                <Button
                  aria-label={`Bỏ thiết bị ${position + 1}`}
                  icon={<DeleteOutlined />}
                  disabled={group.items.length === 1}
                  onClick={() =>
                    update((draft) => {
                      draft.drainage.groups[index].items.splice(position, 1);
                    })
                  }
                />
              </Flex>
              <FieldError path={`${path}.items.${position}.countSource`} />
              <FieldError path={`${path}.items.${position}.manualCount`} />
            </Card>
          ))}
          <Button
            icon={<PlusOutlined />}
            onClick={() =>
              update((draft) => {
                draft.drainage.groups[index].items.push(newDrainItem('lavabo'));
              })
            }
          >
            Thêm thiết bị
          </Button>
        </Form>
      )}
    </Drawer>
  );
}

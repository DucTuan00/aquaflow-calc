// Chỉnh một khu vực thu nước mưa của C.6, hoặc danh sách thiết bị của dòng tổng mái.
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Drawer, Flex, Form, Input, Select, Typography } from 'antd';
import { STORM_DN_OPTIONS, stormCapacity } from '../../engine/lookupTables';
import { DEVICE_LABELS, deviceName, STORM_SECTIONS } from '../../engine/sheets/c6Storm';
import { useProject } from '../../state/ProjectContext';
import type { StormAreaKind, StormDevice } from '../../types/waterSystem';
import { FieldError, FieldInput } from './ValueEditor';

export const STORM_KIND_LABELS: Record<StormAreaKind, string> = {
  roof: STORM_SECTIONS.roof,
  loggia: STORM_SECTIONS.loggia,
  condenser: STORM_SECTIONS.condenser,
  trunk: 'Trục gom nhiều tầng',
};

export const ROOF_TOTAL = 'ROOF_TOTAL';

function sizes(type: StormDevice['type'], slope: StormDevice['slope']) {
  return STORM_DN_OPTIONS.filter((dn) => stormCapacity(type, dn, slope) !== null);
}

function Devices({ devices, path }: { devices: StormDevice[]; path: string }) {
  const { setValue } = useProject();
  const change = (position: number, next: Partial<StormDevice>) => {
    const device = { ...devices[position], ...next };
    // Đổi loại mà DN cũ không còn năng lực thì chọn cỡ đầu tiên có dữ liệu.
    if (stormCapacity(device.type, device.dn, device.slope) === null) device.dn = sizes(device.type, device.slope)[0];
    setValue(path, devices.map((item, i) => (i === position ? device : item)));
  };
  return (
    <>
      <Typography.Title level={5}>Thiết bị thu, thoát</Typography.Title>
      {devices.map((device, position) => (
        <Flex key={position} gap={8} wrap style={{ marginBottom: 8 }}>
          <Select
            aria-label={`Loại thiết bị ${position + 1}`}
            style={{ width: 130 }}
            value={device.type}
            options={(Object.keys(DEVICE_LABELS) as StormDevice['type'][]).map((value) => ({ value, label: DEVICE_LABELS[value] }))}
            onChange={(type) => change(position, { type })}
          />
          <Select
            aria-label={`Đường kính ${position + 1}`}
            style={{ width: 110 }}
            value={device.dn}
            options={sizes(device.type, device.slope).map((value) => ({ value, label: `DN${value}` }))}
            onChange={(dn) => change(position, { dn })}
          />
          {device.type === 'horizontal' && (
            <Select
              aria-label={`Độ dốc ${position + 1}`}
              style={{ width: 100 }}
              value={device.slope}
              options={[
                { value: 1, label: 'Dốc 1%' },
                { value: 2, label: 'Dốc 2%' },
              ]}
              onChange={(slope) => change(position, { slope })}
            />
          )}
          <Button
            aria-label={`Bỏ ${deviceName(device)}`}
            icon={<DeleteOutlined />}
            onClick={() => setValue(path, devices.filter((_, i) => i !== position))}
          />
        </Flex>
      ))}
      <FieldError path={path} />
      <Button
        icon={<PlusOutlined />}
        onClick={() => {
          const used = new Set(devices.map((d) => `${d.type}-${d.dn}`));
          const dn = sizes('stack', 1).find((value) => !used.has(`stack-${value}`)) ?? sizes('stack', 1)[0];
          setValue(path, [...devices, { type: 'stack', dn, slope: 1 }]);
        }}
      >
        Thêm thiết bị
      </Button>
    </>
  );
}

export function StormDrawer({ areaId, onClose }: { areaId: string | null; onClose: () => void }) {
  const { input, setValue } = useProject();
  const index = input.storm.areas.findIndex((area) => area.id === areaId);
  const area = input.storm.areas[index];
  const path = `storm.areas.${index}`;
  const roofTotal = areaId === ROOF_TOTAL;
  const sources = input.storm.areas.slice(0, Math.max(index, 0)).filter((item) => item.kind !== 'trunk');

  return (
    <Drawer
      title={roofTotal ? 'Thiết bị của dòng tổng mái' : area ? `Khu vực: ${area.name}` : 'Khu vực'}
      open={roofTotal || Boolean(area)}
      onClose={onClose}
      width="min(520px, 100vw)"
      destroyOnHidden
    >
      {roofTotal ? (
        <Devices devices={input.storm.roofTotalDevices} path="storm.roofTotalDevices" />
      ) : (
        area && (
          <Form layout="vertical" component="div">
            <Form.Item label="Tên khu vực">
              <Input aria-label="Tên khu vực" value={area.name} onChange={(e) => setValue(`${path}.name`, e.target.value)} />
            </Form.Item>
            <Form.Item label="Loại khu vực" help={area.kind === 'trunk' ? undefined : 'Diện tích tính toán = mặt bằng + tường / 3'}>
              <Select
                aria-label="Loại khu vực"
                value={area.kind}
                options={(Object.keys(STORM_KIND_LABELS) as StormAreaKind[]).map((value) => ({ value, label: STORM_KIND_LABELS[value] }))}
                onChange={(value) => setValue(`${path}.kind`, value)}
              />
            </Form.Item>
            {area.kind === 'trunk' && (
              <>
                <Form.Item label="Gom lưu lượng của khu vực" data-row={`path:${path}.sourceId`}>
                  <Select
                    aria-label="Khu vực nguồn"
                    className={area.sourceId === null ? 'input-missing' : undefined}
                    value={area.sourceId ?? undefined}
                    placeholder="Chọn khu vực đứng trước"
                    options={sources.map((item) => ({ value: item.id, label: item.name }))}
                    onChange={(value) => setValue(`${path}.sourceId`, value)}
                  />
                  {area.sourceId !== null && <FieldError path={`${path}.sourceId`} />}
                </Form.Item>
                <Form.Item label="Số tầng gom">
                  <FieldInput path={`${path}.multiplier`} label="Số tầng gom" missing />
                  <FieldError path={`${path}.multiplier`} />
                </Form.Item>
              </>
            )}
            <Devices devices={area.devices} path={`${path}.devices`} />
          </Form>
        )
      )}
    </Drawer>
  );
}

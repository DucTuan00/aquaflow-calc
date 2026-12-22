// Chỉnh một tuyến của C.4: loại tuyến, tầng phục vụ, tuyến thành phần và thiết bị.
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Collapse, Drawer, Flex, Form, Input, Select, Switch, Typography } from 'antd';
import { FIXTURE_LABELS, FIXTURES } from '../../constants/defaults';
import { C4_COLUMNS, ROUTE_SECTIONS } from '../../engine/sheets/c4Cold';
import { useProject } from '../../state/ProjectContext';
import type { RouteType } from '../../types/waterSystem';
import { LimitedNumber } from './NumberField';
import { FieldError, FieldInput } from './ValueEditor';

export function ColdRouteDrawer({ routeId, onClose }: { routeId: string | null; onClose: () => void }) {
  const { input, calculation, setValue, update } = useProject();
  const line = calculation.sheets.c4.lines.find((item) => item.id === routeId);
  const index = input.cold.routes.findIndex((route) => route.id === routeId);
  const route = input.cold.routes[index];
  const earlier = input.cold.routes.slice(0, Math.max(index, 0));
  const path = `cold.routes.${index}`;

  return (
    <Drawer title={route ? `Tuyến: ${route.name}` : 'Tuyến'} open={Boolean(route)} onClose={onClose} width="min(560px, 100vw)" destroyOnHidden>
      {route && (
        <Form layout="vertical" component="div">
          <Form.Item label="Tên tuyến">
            <Input aria-label="Tên tuyến" value={route.name} onChange={(e) => setValue(`${path}.name`, e.target.value)} />
          </Form.Item>
          <Flex gap={12}>
            <Form.Item label="Phục vụ từ tầng" help="Âm = tầng hầm; dùng cho sơ đồ" style={{ flex: 1 }}>
              <FieldInput path={`${path}.floorFrom`} label="Phục vụ từ tầng" />
              <FieldError path={`${path}.floorFrom`} />
            </Form.Item>
            <Form.Item label="Đến tầng" style={{ flex: 1 }}>
              <FieldInput path={`${path}.floorTo`} label="Đến tầng" />
              <FieldError path={`${path}.floorTo`} />
            </Form.Item>
          </Flex>

          <Typography.Title level={5}>Tuyến thành phần</Typography.Title>
          <Typography.Paragraph type="secondary">
            Số thiết bị = Σ (tuyến thành phần × số lần) + thiết bị thêm. Chỉ chọn được tuyến đứng trước.
          </Typography.Paragraph>
          {route.components.map((component, position) => (
            <div key={position}>
              <Flex gap={8} style={{ marginBottom: 8 }}>
                <Select
                  aria-label={`Tuyến thành phần ${position + 1}`}
                  style={{ flex: 1, minWidth: 0 }}
                  value={component.routeId}
                  options={earlier.map((item) => ({ value: item.id, label: item.name }))}
                  onChange={(value) => setValue(`${path}.components.${position}.routeId`, value)}
                />
                <div style={{ width: 110 }}>
                  <LimitedNumber
                    aria-label={`Số lần ${position + 1}`}
                    value={component.factor}
                    onChange={(value) => setValue(`${path}.components.${position}.factor`, value)}
                  />
                </div>
                <Button
                  aria-label={`Bỏ tuyến thành phần ${position + 1}`}
                  icon={<DeleteOutlined />}
                  onClick={() =>
                    update((draft) => {
                      draft.cold.routes[index].components.splice(position, 1);
                    })
                  }
                />
              </Flex>
              <FieldError path={`${path}.components.${position}.routeId`} />
              <FieldError path={`${path}.components.${position}.factor`} />
            </div>
          ))}
          <Button
            icon={<PlusOutlined />}
            disabled={earlier.length === 0}
            onClick={() =>
              update((draft) => {
                draft.cold.routes[index].components.push({ routeId: draft.cold.routes[index - 1].id, factor: 1 });
              })
            }
          >
            Thêm tuyến thành phần
          </Button>

          <Typography.Title level={5} style={{ marginTop: 20 }}>
            {route.components.length > 0 ? 'Thiết bị thêm ngoài các tuyến thành phần' : 'Số thiết bị của tuyến'}
          </Typography.Title>
          <div className="fixture-grid">
            {FIXTURES.map((fixture) => (
              <Form.Item key={fixture} label={FIXTURE_LABELS[fixture]} data-row={line?.cells[C4_COLUMNS[fixture]].key}>
                <FieldInput path={`${path}.extra.${fixture}`} label={FIXTURE_LABELS[fixture]} />
                <FieldError path={`${path}.extra.${fixture}`} />
              </Form.Item>
            ))}
          </div>

          <Collapse
            ghost
            items={[
              {
                key: 'advanced',
                label: 'Chuyên sâu',
                children: (
                  <>
                    <Form.Item label="Loại tuyến">
                      <Select
                        aria-label="Loại tuyến"
                        value={route.type}
                        options={(Object.keys(ROUTE_SECTIONS) as RouteType[]).map((value) => ({ value, label: ROUTE_SECTIONS[value] }))}
                        onChange={(value) => setValue(`${path}.type`, value)}
                      />
                    </Form.Item>
                    <Form.Item label="Cộng vào dòng Tổng số thiết bị">
                      <Switch aria-label="Cộng vào dòng tổng" checked={route.includeInTotal} onChange={(value) => setValue(`${path}.includeInTotal`, value)} />
                    </Form.Item>
                  </>
                ),
              },
            ]}
          />
        </Form>
      )}
    </Drawer>
  );
}

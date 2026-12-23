// Sơ đồ nguyên lý theo dữ liệu dự án đang mở: hai bản vẽ riêng cho cấp nước và thoát nước.
import { ApartmentOutlined } from '@ant-design/icons';
import { Button, Card, Empty, Flex, Segmented, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import { buildDrawing } from '../schematic/layout';
import { type DrawingKind, DRAWINGS } from '../schematic/parts/frame';
import { buildSchematicData, missingFloorFields } from '../schematic/schematicData';
import { WaterSchematic } from '../schematic/WaterSchematic';
import { autoZoneNote, planSupply } from '../schematic/zoning';

export function SchematicPage() {
  const { input, calculation } = useProject();
  const { navigate } = useNavigation();
  const [kind, setKind] = useState<DrawingKind>('supply');
  const data = useMemo(() => buildSchematicData(input, calculation), [input, calculation]);
  const missing = missingFloorFields(data);
  const drawing = useMemo(() => (missingFloorFields(data).length > 0 ? null : buildDrawing(data, kind)), [data, kind]);

  // Zone tự chia thì nói rõ và chỉ đường tới C.4.
  const plan = drawing && kind === 'supply' ? planSupply(data.floors!, data.basements!, data.risers) : null;
  const zoneNote = plan?.auto ? autoZoneNote(data.floors!, plan.missing) : null;
  const notice = zoneNote ? (
    <Flex align="center" gap={8} wrap>
      <Typography.Text type="secondary">{zoneNote}</Typography.Text>
      <Button type="link" size="small" onClick={() => navigate('c4')}>
        Mở C.4
      </Button>
    </Flex>
  ) : null;

  const title = (
    <Flex align="center" gap={12} wrap>
      <span className="panel-icon small" aria-hidden="true">
        <ApartmentOutlined />
      </span>
      <Typography.Title level={4} className="page-title">
        Sơ đồ nguyên lý
      </Typography.Title>
      <Segmented<DrawingKind>
        value={kind}
        options={(Object.keys(DRAWINGS) as DrawingKind[]).map((value) => ({ value, label: DRAWINGS[value].label }))}
        onChange={setKind}
      />
    </Flex>
  );

  return drawing ? (
    <Flex vertical gap={8}>
      <WaterSchematic key={kind} drawing={drawing} fileName={DRAWINGS[kind].fileName} leading={title} notice={notice} />
    </Flex>
  ) : (
    <Flex vertical gap={8}>
      {title}
      <Card size="small">
        <Empty description={`Chưa vẽ được sơ đồ: hãy nhập ${missing.join(' và ')} ở mục C.0 Tổng quan.`}>
          <Button type="primary" onClick={() => navigate('c0')}>
            Mở C.0 Tổng quan
          </Button>
        </Empty>
      </Card>
    </Flex>
  );
}

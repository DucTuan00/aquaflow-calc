// Sơ đồ nguyên lý theo dữ liệu dự án đang mở.
import { Button, Card, Empty, Flex, Typography } from 'antd';
import { useMemo } from 'react';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import { buildDrawing } from '../schematic/layout';
import { buildSchematicData, missingFloorFields } from '../schematic/schematicData';
import { WaterSchematic } from '../schematic/WaterSchematic';

export function SchematicPage() {
  const { input, calculation } = useProject();
  const { navigate } = useNavigation();
  const { drawing, missing } = useMemo(() => {
    const data = buildSchematicData(input, calculation);
    const missing = missingFloorFields(data);
    return { missing, drawing: missing.length > 0 ? null : buildDrawing(data) };
  }, [input, calculation]);

  return (
    <Flex vertical gap={12}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Sơ đồ nguyên lý
      </Typography.Title>
      <Card size="small">
        {drawing ? (
          <WaterSchematic drawing={drawing} />
        ) : (
          <Empty description={`Chưa vẽ được sơ đồ: hãy nhập ${missing.join(' và ')} ở mục C.0 Tổng quan.`}>
            <Button type="primary" onClick={() => navigate('c0')}>
              Mở C.0 Tổng quan
            </Button>
          </Empty>
        )}
      </Card>
    </Flex>
  );
}

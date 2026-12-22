import { Flex, Segmented, Typography } from 'antd';
import { useProject } from '../../state/ProjectContext';
import { FieldTable } from '../input-panel/FieldTable';
import { Block, RestoreButton, SheetFrame } from '../result-panel/SheetFrame';
import { BLOCK_TITLES, type BlockKind, blockOf, type FixedSheetId, sectionsFor } from './sheetSections';

const SEGMENTS = [
  ['pump.transfer.discharge', 'Ống đẩy bơm chuyển'],
  ['pump.transfer.suction', 'Ống hút bơm chuyển'],
  ['pump.booster.discharge', 'Ống đẩy bơm tăng áp'],
  ['pump.booster.suction', 'Ống hút bơm tăng áp'],
] as const;

/** Cách lấy đường kính trong của bốn đoạn ống C.3. */
function InsideModes() {
  const { input, setValue } = useProject();
  return (
    <Flex gap={16} wrap className="inside-modes">
      {SEGMENTS.map(([path, label]) => {
        const [, pump, segment] = path.split('.') as ['pump', 'transfer' | 'booster', 'discharge' | 'suction'];
        return (
          <Flex key={path} vertical gap={2}>
            <Typography.Text type="secondary">{label}: đường kính trong</Typography.Text>
            <Segmented
              size="small"
              value={input.pump[pump][segment].insideMode}
              options={[
                { value: 'direct', label: 'Nhập trực tiếp' },
                { value: 'wall', label: 'Từ D ngoài và bề dày' },
              ]}
              onChange={(value) => setValue(`${path}.insideMode`, value)}
            />
          </Flex>
        );
      })}
    </Flex>
  );
}

export function FixedSheetPage({ id }: { id: FixedSheetId }) {
  const { calculation } = useProject();
  const sheet = calculation.sheets[id];

  return (
    <SheetFrame sheet={sheet}>
      {(['input', 'adjust', 'result'] as BlockKind[]).map((block) => (
        <Block
          key={block}
          title={BLOCK_TITLES[block]}
          extra={
            block !== 'input' && (
              <RestoreButton rows={sheet.rows.filter((row) => blockOf(row) === block)} title={`${sheet.title}, ${BLOCK_TITLES[block].toLowerCase()}`} />
            )
          }
        >
          {id === 'c3' && block === 'input' && <InsideModes />}
          <FieldTable sections={sectionsFor(sheet, block)} />
        </Block>
      ))}
    </SheetFrame>
  );
}

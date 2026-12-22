import { Alert, App as AntApp, ConfigProvider, Form, Layout } from 'antd';
// Dùng bản ESM: bản "antd/locale/vi_VN" là CommonJS nên Vite 8 import ra sai dạng.
import viVN from 'antd/es/locale/vi_VN';
import { useCallback, useMemo, useRef, useState } from 'react';
import { AppHeader } from './components/layout/AppHeader';
import { Workspace } from './components/layout/Workspace';
import { InputPanel } from './components/input-panel/InputPanel';
import { ResultPanel, type ResultTabKey } from './components/result-panel/ResultPanel';
import { WaterSchematic } from './components/schematic/WaterSchematic';
import { svgToPng } from './components/schematic/svgUtils';
import { DEFAULT_INPUT, SAMPLE_INPUT } from './constants/defaults';
import { buildSchematicData, calculateWaterSystem } from './engine/calculations';
import { validateInput } from './engine/validation';
import { exportToExcel } from './services/excelExport';
import type { InputErrors, WaterSystemInput } from './types/waterSystem';

function MainScreen() {
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<WaterSystemInput>();
  /** Bộ thông số hợp lệ gần nhất; mọi kết quả đều tính từ đây. */
  const [input, setInput] = useState<WaterSystemInput>(DEFAULT_INPUT);
  const [errors, setErrors] = useState<InputErrors>({});
  const [activeTab, setActiveTab] = useState<ResultTabKey>('drawing');
  const [exporting, setExporting] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const result = useMemo(() => calculateWaterSystem(input), [input]);
  const schematic = useMemo(() => buildSchematicData(input, result), [input, result]);
  const errorMessages = Object.values(errors);
  const invalid = errorMessages.length > 0;

  const applyValues = useCallback((values: unknown) => {
    const validation = validateInput(values);
    if (validation.success) {
      setInput(validation.data);
      setErrors({});
    } else {
      setErrors(validation.errors);
    }
  }, []);

  const loadValues = (values: WaterSystemInput, notice: string) => {
    form.setFieldsValue(values);
    applyValues(values);
    message.success(notice);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      if (!svgRef.current) {
        throw new Error('Chưa có bản vẽ để xuất');
      }
      const png = await svgToPng(svgRef.current);
      const fileName = await exportToExcel(input, result, png);
      message.success(`Đã xuất file ${fileName}`);
    } catch (error) {
      console.error(error);
      message.error(`Xuất Excel thất bại: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout className="app-layout">
      <AppHeader
        projectName={input.projectName}
        exporting={exporting}
        exportDisabled={invalid}
        onLoadSample={() => loadValues(SAMPLE_INPUT, 'Đã nạp dữ liệu mẫu')}
        onReset={() => loadValues(DEFAULT_INPUT, 'Đã đặt lại thông số mặc định')}
        onExport={handleExport}
      />
      <Layout.Content className="app-content">
        <Workspace
          left={
            <InputPanel
              form={form}
              errors={errors}
              initialValues={DEFAULT_INPUT}
              onValuesChange={applyValues}
            />
          }
          right={
            <>
              {invalid && (
                <Alert
                  className="input-alert"
                  type="warning"
                  showIcon
                  message="Thông số chưa hợp lệ – đang hiển thị kết quả hợp lệ gần nhất"
                  description={errorMessages.join('; ')}
                />
              )}
              <ResultPanel
                result={result}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                drawing={<WaterSchematic ref={svgRef} data={schematic} exportDisabled={invalid} />}
              />
            </>
          }
        />
      </Layout.Content>
    </Layout>
  );
}

export default function App() {
  return (
    <ConfigProvider
      locale={viVN}
      // addonAfter được dùng có chủ đích: gom cảnh báo deprecated thành một console.warn.
      warning={{ strict: false }}
      theme={{
        token: { colorPrimary: '#0b5cad', colorInfo: '#0b5cad', borderRadius: 4 },
        components: { Layout: { headerBg: '#0b3d66', bodyBg: '#f3f6f9' } },
      }}
    >
      <AntApp>
        <MainScreen />
      </AntApp>
    </ConfigProvider>
  );
}

// Dự án dùng cho kiểm thử: dự án mẫu được thêm khu vực, tuyến, trục thoát, khu vực mưa và giá trị nhập tay.
import { createSampleProject, newArea, newDrainGroup, newDrainItem, newRoute, newStormArea } from '../constants/defaults';
import type { ProjectInput } from '../types/waterSystem';

export function extendedProject(): ProjectInput {
  const project = createSampleProject();
  project.info.projectName = 'Dự án mở rộng';

  const byUnit = { ...newArea('domestic'), id: 'them-sh', name: 'Nhà trẻ', peopleMode: 'byUnit' as const, units: 12, personsPerUnit: 4, rate: 100 };
  const byArea = { ...newArea('domestic'), id: 'them-dt', name: 'Văn phòng', method: 'area' as const, area: 250, rate: 8 };
  project.water.areas.push(byUnit, byArea, { ...newArea('technical'), id: 'them-kt', name: 'Rửa xe', area: 120, rate: 2, shifts: 2 });

  const branch = { ...newRoute('branch'), id: 'them-nhanh', name: 'Căn hộ 1WC' };
  branch.extra = { ...branch.extra, lavabo: 1, shower: 1, toilet: 1, sink: 1, washer: 1, tap: 2 };
  const boosted = { ...newRoute('boosted'), id: 'them-truc', name: 'Trục tầng kỹ thuật', floorFrom: 20, floorTo: 21 };
  boosted.components = [{ routeId: 'ch-2wc', factor: 4 }];
  boosted.extra = { ...boosted.extra, urinal: 3, bath: 1 };
  boosted.includeInTotal = true;
  // Chèn vào nhóm cùng loại để thêm hàng ở giữa bảng.
  project.cold.routes.splice(3, 0, branch);
  project.cold.routes.splice(7, 0, boosted);

  const stack = { ...newDrainGroup('stack'), id: 'them-xi', name: 'Ống đứng thoát xí tầng kỹ thuật', length: 12 };
  stack.items = [{ ...newDrainItem('toilet'), countSource: 'them-truc' }, { ...newDrainItem('urinal'), manualCount: 2 }];
  const vent = { ...newDrainGroup('vent'), id: 'them-hoi', name: 'Ống thông hơi tầng kỹ thuật', length: 30, sizeOverride: 110 };
  vent.items = [{ ...newDrainItem('lavabo'), countSource: 'them-nhanh' }, { ...newDrainItem('sink'), manualCount: 5 }];
  project.drainage.groups.push(stack, vent);

  const roof = { ...newStormArea('roof'), id: 'them-mai', name: 'Mái tum', planArea: 60, wallArea: 30, factorK: 1.5 };
  roof.devices = [
    { type: 'stack', dn: 125, slope: 1 },
    { type: 'horizontal', dn: 100, slope: 2 },
  ];
  const condenser = { ...newStormArea('condenser'), id: 'them-nong', name: 'Hốc giàn nóng 2', planArea: 3, wallArea: 4 };
  condenser.devices = [{ type: 'funnel', dn: 80, slope: 1 }];
  const trunk = { ...newStormArea('trunk'), id: 'them-gom', name: 'Trục thoát giàn nóng', sourceId: 'them-nong', multiplier: 9 };
  trunk.devices = [{ type: 'stack', dn: 100, slope: 1 }];
  project.storm.areas.push(roof, condenser, trunk);

  project.water.betaMaxOverride = 2.5;
  project.cold.routes[0].sizeOverride = 32;
  project.drainage.groups[0].sizeOverride = 140;
  project.tank.meterDN = 'DN100';
  project.pump.transfer.headOverride = 100;
  project.pump.booster.discharge.insideMode = 'direct';
  project.pump.booster.discharge.inside = 52.5;
  project.septic.surfaceOverride = 60;
  project.grease.mealsOverride = 300;
  return project;
}

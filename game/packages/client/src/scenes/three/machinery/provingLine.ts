/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { paint as p } from '../atelier';
import { bench } from '../architecture/yardBench';
import { axial, both } from '../architecture/yardLine';
import { unit } from '../architecture/yardStock';
import { desk } from './sectionDetails';
import { assemblyFloor } from './yardStation';

export const createProvingLine = assemblyFloor('military_district', (line, fit) => {
  const a = line.kit;
  line.fixed('unitBed', () => {
    a.box(p.joint,[-.015,.104,-.055],[.65,.04,.465]);
    for (const s of both) {
      a.box(p.slate,[-.023,.166,-.055+s*.161],[.62,.084,.085]);
      for (let i = 0; i < 4; i++) {
        const x = -.262+.151*i;
        a.box(p.steel,[x,.161,-.055+s*.212],[.115,.046,.017]);
        a.box(p.ochre,[x,.175,-.055+s*.223],[.096,.01,.005]);
      }
    }
    for (const x of [-.252,-.063,.126,.249])
      a.drum(p.brass,[x,.166,-.055],.047,.084,.047,12);
    a.box(p.steel,[-.018,.219,-.055],[.65,.022,.415]);
    a.drum(p.cobalt,[-.018,.235,-.055],.191,.01,.191,24);
    for (const s of both) {
      a.box(p.frost,[-.018,.235,-.055+s*.196],[.643,.01,.024]);
      for (let j = -5; j <= 5; j++)
        a.box(p.terra,[j*.05-.02,.241,-.055+s*.196],[.008,.002,.023],[0,.32,0]);
    }
  });
  const piece = fit.part;
  if (piece?.kind === 'unit') line.seat('unitBed/part', () => unit(a,[-.018,.24,-.055],piece,true));
  line.fixed('serviceRamp', () => {
    for (let i = 0; i < 9; i++) {
      const y = .0925+i*.017;
      a.box(p.frost,[-.428+i*.01,y,-.047],[.012,.017,.26]);
      a.box(p.ochre,[-.428+i*.01,y+.007,-.047],[.013,.003,.218]);
    }
    for (const s of both) {
      a.beam(p.slate,[-.43,.094,-.047+s*.134],[-.34,.234,-.047+s*.134],.01);
      a.beam(p.ochre,[-.43,.156,-.047+s*.134],[-.34,.296,-.047+s*.134],.006);
      for (const d of [0,1]) a.beam(p.steel,[-.43+.09*d,.094+.14*d,-.047+s*.134],
        [-.43+.09*d,.156+.14*d,-.047+s*.134],.004);
    }
  });
  line.fixed('pitProbe', () => {
    for (const s of both) {
      a.box(p.slate,[s*.295,.132,.227],[.077,.096,.073]);
      a.box(p.mint,[s*.295,.191,.227],[.054,.022,.072]);
      a.box(p.ochre,[s*.287,.229,.226],[.033,.056,.046]);
    }
    a.box(p.carbon,[0,.184,.226],[.544,.047,.061]);
    for (const s of both) a.box(p.steel,[0,.213,.226+s*.021],[.534,.011,.012]);
  });
  line.slide('pitProbe/slide', () => {
    const x = -.204;
    a.box(p.steel,[x,.2335,.226],[.112,.03,.066]);
    a.box(p.mint,[x,.271,.226],[.083,.045,.055]);
    a.box(p.ochre,[x,.308,.21],[.035,.029,.081]);
    a.drum(p.frost,[x,.313,.178],.032,.053,.032,12,axial);
    a.drum(p.glass,[x,.313,.145],.022,.013,.022,12,axial);
    a.box(p.joint,[x,.269,.256],[.06,.018,.005]);
  });
  line.indicator('pitProbe',[.287,.231,.252],[.023,.032,.006],'main',p.lime);
  bench(line,'armourTest',[.227,.084,.359],fit.article);
  desk(line,'yardDesk',[-.298,.084,.41]);

  if (line.level >= 2) {
    line.fixed('aimReader', () => {
      a.drum(p.slate,[.382,.139,-.086],.069,.11,.058,16);
      a.drum(p.mint,[.382,.335,-.086],.043,.282,.043,12);
      for (let i = 0; i < 4; i++) a.drum(p.brass,[.382,.236+i*.057,-.086],.05,.014,.049,12);
      a.box(p.steel,[.382,.481,-.086],[.116,.038,.113]);
      a.drum(p.frost,[.382,.514,-.086],.045,.028,.045,12);
    });
    line.spin('aimReader/turret',[.382,.573,-.086],[0,1,0],8,() => {
      a.drum(p.carbon,[.382,.538,-.086],.039,.02,.039,12);
      a.box(p.pearl,[.382,.573,-.086],[.104,.05,.074]);
      a.drum(p.cobalt,[.382,.573,-.042],.027,.023,.027,12,axial);
      a.drum(p.glass,[.382,.573,-.026],.022,.009,.022,12,axial);
      a.box(p.terra,[.382,.603,-.114],[.057,.01,.012]);
    });
  }
  if (line.level === 3) {
    line.fixed('proofFrame', () => {
      for (const s of both) {
        const x = s*.311;
        a.box(p.slate,[x,.423,-.324],[.079,.678,.075]);
        a.box(p.mint,[x,.526,-.324],[.085,.181,.084]);
        a.box(p.frost,[x,.74,-.191],[.078,.057,.376]);
        a.beam(p.ochre,[x,.452,-.294],[x,.721,-.032],.019);
        for (let j = 0; j < 5; j++) a.box(p.joint,[x,.46+j*.032,-.28],[.066,.018,.004]);
      }
      a.box(p.carbon,[0,.754,-.054],[.633,.04,.077]);
      a.box(p.steel,[0,.785,-.054],[.696,.022,.092]);
      for (const x of [-.18,.18]) a.box(p.brass,[x,.819,-.054],[.083,.046,.07]);
    });
    line.slide('proofFrame/yoke', () => {
      a.box(p.steel,[0,.715,-.054],[.395,.031,.061]);
      for (const s of both) {
        a.box(p.ochre,[s*.18,.689,-.054],[.054,.021,.081]);
        a.box(p.glass,[s*.18,.675,-.054],[.035,.007,.063]);
      }
      for (let i = -4; i <= 4; i++) a.box(p.pearl,[i*.031,.714,-.021],[.008,.016,.005]);
    });
  }
});

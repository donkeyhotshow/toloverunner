import { ExtendedObstacleType } from './LevelObjectTypes';
import { PatternDifficulty, VerticalLevel, type LevelSegment } from './LevelPatternLibrary';

/** Reusable multi-beat phrases built from explicit obstacle and coin arrangements. */
export const PATTERN_CHAINS: LevelSegment[] = [
  { id:'CHAIN-E01', difficulty:PatternDifficulty.EASY, name:'Coin Trail Weave', idea:'Three readable beats: block, change lane, collect.', length:48, nextPossible:['CHAIN-E02','CHAIN-M01'], elements:[
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:-1,z:10},{type:'coin',lane:0,z:8},{type:'coin',lane:0,z:13},{type:'coin',lane:0,z:18},
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:0,z:27},{type:'coin',lane:1,z:25},{type:'coin',lane:1,z:30},
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:1,z:39},{type:'coin',lane:0,z:37},{type:'coin',lane:0,z:42}
  ]},
  { id:'CHAIN-E02', difficulty:PatternDifficulty.EASY, name:'Jump and Reward', idea:'A jump lesson with a clear elevated coin line and recovery tail.', length:50, nextPossible:['CHAIN-E01','CHAIN-M02'], elements:[
    {type:ExtendedObstacleType.JUMP_ONLY,lane:0,z:16},{type:'coin',lane:0,z:10,yLevel:VerticalLevel.HI},{type:'coin',lane:0,z:16,yLevel:VerticalLevel.HI},{type:'coin',lane:0,z:22,yLevel:VerticalLevel.HI},
    {type:'coin',lane:-1,z:16},{type:'coin',lane:1,z:16},{type:'coin',lane:-1,z:34},{type:'coin',lane:0,z:34},{type:'coin',lane:1,z:34}
  ]},
  { id:'CHAIN-M01', difficulty:PatternDifficulty.MEDIUM, name:'Alternating Gate', idea:'Three lane changes with coin breadcrumbs on the open lane.', length:60, nextPossible:['CHAIN-M02','CHAIN-H01'], elements:[
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:-1,z:12},{type:'coin',lane:0,z:8},{type:'coin',lane:0,z:13},
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:0,z:30},{type:'coin',lane:1,z:26},{type:'coin',lane:1,z:31},
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:1,z:48},{type:'coin',lane:0,z:44},{type:'coin',lane:0,z:49},{type:'crystal',lane:0,z:54}
  ]},
  { id:'CHAIN-M02', difficulty:PatternDifficulty.MEDIUM, name:'Jump-Slide-Collect', idea:'Alternating vertical actions followed by a safe coin sweep.', length:64, nextPossible:['CHAIN-M01','CHAIN-H02'], elements:[
    {type:ExtendedObstacleType.JUMP_ONLY,lane:-1,z:14},{type:'coin',lane:-1,z:9,yLevel:VerticalLevel.HI},{type:'coin',lane:-1,z:14,yLevel:VerticalLevel.HI},
    {type:ExtendedObstacleType.SLIDE_ONLY,lane:1,z:34},{type:'coin',lane:1,z:29,yLevel:VerticalLevel.LOW},{type:'coin',lane:1,z:34,yLevel:VerticalLevel.LOW},
    {type:'coin',lane:-1,z:50},{type:'coin',lane:0,z:50},{type:'coin',lane:1,z:50}
  ]},
  { id:'CHAIN-H01', difficulty:PatternDifficulty.HARD, name:'Two-Lane Pressure', idea:'Two blocked lanes per beat, rotating safe lane and reward.', length:72, nextPossible:['CHAIN-H02','CHAIN-X01'], elements:[
    {type:ExtendedObstacleType.VIRUS_KILLER,lane:-1,z:14},{type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:0,z:14},{type:'coin',lane:1,z:10},{type:'coin',lane:1,z:15},{type:'crystal',lane:1,z:20},
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:0,z:36},{type:ExtendedObstacleType.CELL_MEMBRANE,lane:1,z:36},{type:'coin',lane:-1,z:32},{type:'coin',lane:-1,z:37},
    {type:ExtendedObstacleType.VIRUS_KILLER,lane:-1,z:58},{type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:1,z:58},{type:'coin',lane:0,z:54},{type:'coin',lane:0,z:59}
  ]},
  { id:'CHAIN-H02', difficulty:PatternDifficulty.HARD, name:'Risk and Recovery', idea:'A readable obstacle pair followed by a broad coin recovery.', length:76, nextPossible:['CHAIN-H01','CHAIN-X01'], elements:[
    {type:ExtendedObstacleType.DODGE_ONLY,lane:0,z:16},{type:'coin',lane:-1,z:12},{type:'coin',lane:1,z:12},
    {type:ExtendedObstacleType.JUMP_ONLY,lane:1,z:36},{type:'coin',lane:1,z:31,yLevel:VerticalLevel.HI},{type:'coin',lane:1,z:36,yLevel:VerticalLevel.HI},{type:'coin',lane:1,z:41,yLevel:VerticalLevel.HI},
    {type:'coin',lane:-1,z:58},{type:'coin',lane:0,z:58},{type:'coin',lane:1,z:58}
  ]},
  { id:'CHAIN-X01', difficulty:PatternDifficulty.EXTREME, name:'Final Weave', idea:'Fast alternating safe lanes; no simultaneous three-lane lock.', length:84, nextPossible:['CHAIN-H01','CHAIN-H02'], elements:[
    {type:ExtendedObstacleType.VIRUS_KILLER,lane:-1,z:12},{type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:0,z:12},{type:'coin',lane:1,z:8},{type:'coin',lane:1,z:13},
    {type:ExtendedObstacleType.VIRUS_KILLER,lane:0,z:34},{type:ExtendedObstacleType.CELL_MEMBRANE,lane:1,z:34},{type:'coin',lane:-1,z:30},{type:'coin',lane:-1,z:35},
    {type:ExtendedObstacleType.BACTERIA_BLOCKER,lane:-1,z:56},{type:ExtendedObstacleType.VIRUS_KILLER,lane:1,z:56},{type:'coin',lane:0,z:52},{type:'coin',lane:0,z:57},
    {type:'coin',lane:-1,z:74},{type:'coin',lane:0,z:74},{type:'coin',lane:1,z:74}
  ]}
];

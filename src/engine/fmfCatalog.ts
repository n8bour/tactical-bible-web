// Generated from Tactics Lab's FM27 catalog (`tactics_ui/catalog.json`): position masks,
// role flag bits, and their Tactical Bible equivalents. Do not edit by hand.

/** FM27 position mask → Tactical Bible slot code. */
export const FM27_POSITION_SLOTS: ReadonlyMap<number, string> = new Map<number, string>([
  [1, 'GK'], // GK
  [4, 'DR'], // DR
  [8, 'DL'], // DL
  [16, 'DC'], // DC
  [2097168, 'DCR'], // DCR
  [1048592, 'DCL'], // DCL
  [32, 'WBR'], // WBR
  [64, 'WBL'], // WBL
  [128, 'DM'], // DMC
  [2097280, 'DMR'], // DMR
  [1048704, 'DML'], // DML
  [256, 'MR'], // MR
  [512, 'ML'], // ML
  [1024, 'MC'], // MC
  [2098176, 'MCR'], // MCR
  [1049600, 'MCL'], // MCL
  [2048, 'AMR'], // AMR
  [4096, 'AML'], // AML
  [8192, 'AMC'], // AMC
  [2105344, 'AMCR'], // AMCR
  [1056768, 'AMCL'], // AMCL
  [16384, 'ST'], // ST
  [2113536, 'STR'], // STR
  [1064960, 'STL'], // STL
]);

/** FM27 In Possession role bit → Tactical Bible IP role id. */
export const FM27_IP_ROLE_IDS: ReadonlyMap<bigint, string> = new Map<bigint, string>([
  [274877906944n, 'awb'], // AdvancedWingBack
  [8796093022208n, 'pw'], // PlaymakingWinger
  [36028797018963968n, 'pwb'], // PlaymakingWingBack
  [536870912n, 'nncb'], // NoNonsenseCentreBack
  [18014398509481984n, 'ocb'], // OverlappingCentreBack
  [144115188075855872n, 'mp'], // MidfieldPlaymaker
  [9007199254740992n, 'nngk'], // NoNonsenseGoalkeeper
  [512n, 'am_ip'], // AttackingMidfielder
  [2251799813685248n, 'ocb'], // WideCentreBack
  [262144n, 'tf'], // TargetForward
  [1024n, 'dlf'], // DeepLyingForward
  [4503599627370496n, 'ifb'], // InsideFullBack
  [4096n, 'bpgk'], // BallPlayingGoalkeeper
  [1099511627776n, 'f9'], // FalseNine
  [281474976710656n, 'wcm'], // WideCentralMidfielder
  [70368744177664n, 'b2bp'], // BoxToBoxPlaymaker
  [134217728n, 'if_ip'], // InsideForward
  [32n, 'cm_ip'], // CentralMidfielder
  [2199023255552n, 'ss'], // SecondStriker
  [1n, 'gk_ip'], // Goalkeeper
  [4294967296n, 'fr'], // FreeRole
  [34359738368n, 'hb'], // HalfBack
  [562949953421312n, 'iw_ip'], // InsideWinger
  [2048n, 'cf_ip'], // CentreForward
  [16777216n, 'bpcb'], // BallPlayingCentreBack
  [17592186044416n, 'iwb'], // InsideWingBack
  [65536n, 'b2b'], // BoxToBoxMidfielder
  [8n, 'wb_ip'], // WingBack
  [2147483648n, 'chf'], // ChannelForward
  [128n, 'w_ip'], // Winger
  [32768n, 'dlp'], // DeepLyingPlaymaker
  [131072n, 'ap'], // AdvancedPlaymaker
  [16n, 'dm_ip'], // DefensiveMidfielder
  [2n, 'cb_ip'], // CentreBack
  [16384n, 'acb'], // AdvancedCentreBack
  [4n, 'fb_ip'], // FullBack
  [64n, 'wm_ip'], // WideMidfielder
  [72057594037927936n, 'chm'], // ChannelMidfielder
  [524288n, 'poa'], // Poacher
  [35184372088832n, 'wf_ip'], // WideForward
]);

/** FM27 Out of Possession role bit → Tactical Bible OOP role id. */
export const FM27_OOP_ROLE_IDS: ReadonlyMap<bigint, string> = new Map<bigint, string>([
  [64n, 'cb_oop'], // OPWideCentreBack
  [68719476736n, 'twm'], // OPTrackingWideMidfielder
  [32n, 'ccb'], // OPCoveringCentreBack
  [1073741824n, 'am_oop'], // OPAttackingMidfielder
  [256n, 'cwcb'], // OPCoveringWideCentreBack
  [262144n, 'sdm'], // OPScreeningDefensiveMidfielder
  [2048n, 'hfb'], // OPHoldingFullBack
  [32768n, 'dm_oop'], // OPDefensiveMidfielder
  [65536n, 'ddm'], // OPDroppingDefensiveMidfielder
  [2199023255552n, 'wow'], // OPWideOutletWinger
  [274877906944n, 'w_oop'], // OPWinger
  [35184372088832n, 'socf'], // OPSplittingOutletCentreForward
  [16384n, 'hwb'], // OPHoldingWingBack
  [128n, 'swcb'], // OPStoppingWideCentreBack
  [4294967296n, 'coam'], // OPCentralOutletAttackingMidfielder
  [1048576n, 'cm_oop'], // OPCentralMidfielder
  [137438953472n, 'wowm'], // OPWideOutletWideMidfielder
  [1024n, 'pfb'], // OPPressingFullBack
  [4096n, 'wb_oop'], // OPWingBack
  [8192n, 'prwb'], // OPPressingWingBack
  [8796093022208n, 'tcf'], // OPTrackingCentreForward
  [134217728n, 'pcm'], // OPPressingCentralMidfielder
  [8n, 'cb_oop'], // OPCentreBack
  [512n, 'fb_oop'], // OPFullBack
  [1n, 'gk_oop'], // OPGoalkeeper
  [16n, 'scb'], // OPStoppingCentreBack
  [4398046511104n, 'cf_oop'], // OPCentreForward
  [1099511627776n, 'iow'], // OPInsideOutletWinger
  [524288n, 'wcdm'], // OPWideCoverDefensiveMidfielder
  [2147483648n, 'tam'], // OPTrackingAttackingMidfielder
  [34359738368n, 'wm_oop'], // OPWideMidfielder
  [536870912n, 'wccm'], // OPWideCoverCentralMidfielder
  [8589934592n, 'soam'], // OPSplittingOutletAttackingMidfielder
  [131072n, 'pdm'], // OPPressingDefensiveMidfielder
  [4n, 'lhk'], // OPLineKeeper
  [268435456n, 'scm'], // OPScreeningCentralMidfielder
  [17592186044416n, 'cocf'], // OPCentralOutletCentreForward
  [2n, 'swk'], // OPSweeperKeeper
  [549755813888n, 'tw'], // OPTrackingWinger
]);

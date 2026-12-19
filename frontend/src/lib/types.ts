export interface InverterData {
  ppv1?: number
  ppv2?: number
  vbattery?: number
  ibattery?: number
  pbattery?: number
  ac_active_power?: number
  battery_soc?: number
  bms_temperature?: number
  pv_energy_day?: number
  battery_charge_day?: number
  battery_discharge_day?: number
  total_load_power?: number
}

export interface Reading {
  type?: string
  timestamp: string
  date?: string
  data: InverterData
}

export interface PauseResponse {
  success?: boolean
  paused: boolean
}

export interface ActionResult {
  success: boolean
  error?: string
  verified_value?: number | null
}

export interface RegisterValue {
  value: number
  register: number
}

export interface SettingsResponse {
  meter_target_power_offset: RegisterValue | null
  grid_export_limit: RegisterValue | null
}

export interface SocLimitResponse {
  value: number | null
  register: number
}

export interface SocScheduleEntry {
  day: number // 0=Mon … 6=Sun
  time: string
  value: number
  enabled: boolean
}

export interface Schedule {
  enabled: boolean
  entries: SocScheduleEntry[]
}

export interface ExportScheduleEntry {
  day: number // -1 = every day, else 0=Mon … 6=Sun
  time: string
  value: number
  enabled: boolean
}

export interface ExportSchedule {
  enabled: boolean
  entries: ExportScheduleEntry[]
}

export interface ScheduleSlot {
  day: number
  day_name: string
  time: string
  value: number
  daily: boolean
}

export interface ExportScheduleStatus {
  server_time: string
  enabled: boolean
  paused: boolean
  active: ScheduleSlot | null
  next: ScheduleSlot | null
  override: { value: number; set_at: string } | null
  last_tick: string
  last_action: string
  last_write: string | null
  last_error: string | null
}

export interface InverterConfig {
  inverter_ip: string
  modbus_port: number
  slave_id: number
  poll_interval: number
  soc_schedule?: Schedule
  export_schedule?: ExportSchedule
}

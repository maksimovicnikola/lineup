
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "courts": {
                  Row: {
                    "id": string,"name": string,"position": number,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"position": number,"venue_id": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"position"?: number,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "courts_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"free_players": {
                  Row: {
                    "active": boolean,"consent_at": string,"created_at": string,"id": string,"link_version": number,"name": string,"phone": string,"position": string,"venue_id": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"consent_at"?: string,"created_at"?: string,"id"?: string,"link_version"?: number,"name": string,"phone": string,"position": string,"venue_id": string,"weekdays"?: (number)[]
                  }
                  Update: {
                    "active"?: boolean,"consent_at"?: string,"created_at"?: string,"id"?: string,"link_version"?: number,"name"?: string,"phone"?: string,"position"?: string,"venue_id"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "free_players_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"leagues": {
                  Row: {
                    "created_at": string,"id": string,"legs": number,"name": string,"start_date": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"legs"?: number,"name": string,"start_date": string,"venue_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"legs"?: number,"name"?: string,"start_date"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leagues_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"match_events": {
                  Row: {
                    "actor": string,"channel": string,"created_at": string,"id": string,"match_id": string,"payload": NonNullable<Json>,"seq": number,"type": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor": string,"channel"?: string,"created_at"?: string,"id"?: string,"match_id": string,"payload"?: NonNullable<Json>,"seq"?: never,"type": string,"venue_id": string
                  }
                  Update: {
                    "actor"?: string,"channel"?: string,"created_at"?: string,"id"?: string,"match_id"?: string,"payload"?: NonNullable<Json>,"seq"?: never,"type"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_events_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_events_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "away_player_id": string | null,"away_score": number | null,"away_team_id": string,"cancelled_by": string | null,"confirmed_away": boolean,"confirmed_home": boolean,"court_id": string | null,"created_at": string,"deposit_used": boolean,"home_player_id": string | null,"home_score": number | null,"home_team_id": string,"id": string,"league_id": string,"proposed_by": string | null,"proposed_court_id": string | null,"proposed_date": string | null,"proposed_time": string | null,"result_at": string | null,"result_by": string | null,"result_status": string | null,"round_id": string,"slot_date": string | null,"slot_time": string | null,"status": string,"updated_at": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "away_player_id"?: string | null,"away_score"?: number | null,"away_team_id": string,"cancelled_by"?: string | null,"confirmed_away"?: boolean,"confirmed_home"?: boolean,"court_id"?: string | null,"created_at"?: string,"deposit_used"?: boolean,"home_player_id"?: string | null,"home_score"?: number | null,"home_team_id": string,"id"?: string,"league_id": string,"proposed_by"?: string | null,"proposed_court_id"?: string | null,"proposed_date"?: string | null,"proposed_time"?: string | null,"result_at"?: string | null,"result_by"?: string | null,"result_status"?: string | null,"round_id": string,"slot_date"?: string | null,"slot_time"?: string | null,"status"?: string,"updated_at"?: string,"venue_id": string
                  }
                  Update: {
                    "away_player_id"?: string | null,"away_score"?: number | null,"away_team_id"?: string,"cancelled_by"?: string | null,"confirmed_away"?: boolean,"confirmed_home"?: boolean,"court_id"?: string | null,"created_at"?: string,"deposit_used"?: boolean,"home_player_id"?: string | null,"home_score"?: number | null,"home_team_id"?: string,"id"?: string,"league_id"?: string,"proposed_by"?: string | null,"proposed_court_id"?: string | null,"proposed_date"?: string | null,"proposed_time"?: string | null,"result_at"?: string | null,"result_by"?: string | null,"result_status"?: string | null,"round_id"?: string,"slot_date"?: string | null,"slot_time"?: string | null,"status"?: string,"updated_at"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_away_player_id_fkey"
      columns: ["away_player_id"]
isOneToOne: false
      referencedRelation: "free_players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_home_player_id_fkey"
      columns: ["home_player_id"]
isOneToOne: false
      referencedRelation: "free_players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_proposed_court_id_fkey"
      columns: ["proposed_court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_round_id_fkey"
      columns: ["round_id"]
isOneToOne: false
      referencedRelation: "rounds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"message_log": {
                  Row: {
                    "body": string,"channel": string,"created_at": string,"id": string,"kind": string,"match_id": string | null,"recipient_name": string,"recipient_phone": string | null,"status": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"channel": string,"created_at"?: string,"id"?: string,"kind": string,"match_id"?: string | null,"recipient_name": string,"recipient_phone"?: string | null,"status"?: string,"venue_id": string
                  }
                  Update: {
                    "body"?: string,"channel"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"match_id"?: string | null,"recipient_name"?: string,"recipient_phone"?: string | null,"status"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_log_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_log_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"ratings": {
                  Row: {
                    "comment": string | null,"created_at": string,"hidden": boolean,"id": string,"match_id": string,"player_id": string,"score": number,"team_id": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"hidden"?: boolean,"id"?: string,"match_id": string,"player_id": string,"score": number,"team_id": string,"venue_id": string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"hidden"?: boolean,"id"?: string,"match_id"?: string,"player_id"?: string,"score"?: number,"team_id"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ratings_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ratings_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "free_players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ratings_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ratings_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"rounds": {
                  Row: {
                    "created_at": string,"id": string,"league_id": string,"number": number,"sent_at": string | null,"status": string,"venue_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"league_id": string,"number": number,"sent_at"?: string | null,"status"?: string,"venue_id": string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"league_id"?: string,"number"?: number,"sent_at"?: string | null,"status"?: string,"venue_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rounds_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rounds_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"slot_rentals": {
                  Row: {
                    "court_id": string,"created_at": string,"id": string,"note": string,"slot_date": string,"slot_time": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "court_id": string,"created_at"?: string,"id"?: string,"note"?: string,"slot_date": string,"slot_time": string,"venue_id": string
                  }
                  Update: {
                    "court_id"?: string,"created_at"?: string,"id"?: string,"note"?: string,"slot_date"?: string,"slot_time"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "slot_rentals_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "slot_rentals_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "availability": (string)[],"availability_updated_at": string | null,"captain_name": string,"captain_phone": string,"created_at": string,"id": string,"league_id": string,"link_version": number,"name": string,"seq": number,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability"?: (string)[],"availability_updated_at"?: string | null,"captain_name": string,"captain_phone": string,"created_at"?: string,"id"?: string,"league_id": string,"link_version"?: number,"name": string,"seq"?: never,"venue_id": string
                  }
                  Update: {
                    "availability"?: (string)[],"availability_updated_at"?: string | null,"captain_name"?: string,"captain_phone"?: string,"created_at"?: string,"id"?: string,"league_id"?: string,"link_version"?: number,"name"?: string,"seq"?: never,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venue_members": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: string,"user_id": string,"venue_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "venue_members_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venues": {
                  Row: {
                    "city": string,"contact_phone": string | null,"created_at": string,"id": string,"name": string,"public_slots": boolean,"settings": NonNullable<Json>,"settings_saved_at": string | null,"setup_completed": boolean,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string,"contact_phone"?: string | null,"created_at"?: string,"id"?: string,"name": string,"public_slots"?: boolean,"settings"?: NonNullable<Json>,"settings_saved_at"?: string | null,"setup_completed"?: boolean,"slug": string
                  }
                  Update: {
                    "city"?: string,"contact_phone"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"public_slots"?: boolean,"settings"?: NonNullable<Json>,"settings_saved_at"?: string | null,"setup_completed"?: boolean,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "is_venue_manager":
{ Args: { "target": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const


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
            "assets": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"ext": string,"id": string,"kind": Database["public"]['Enums']["entity_kind"],"mime": string | null,"name": string,"owner_id": string,"size": number,"system": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"ext"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"mime"?: string | null,"name": string,"owner_id"?: string,"size": number,"system"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"ext"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"mime"?: string | null,"name"?: string,"owner_id"?: string,"size"?: number,"system"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_entity_fkey"
      columns: ["id","kind","owner_id"]
isOneToOne: false
      referencedRelation: "entities"
      referencedColumns: ["id","kind","owner_id"]
    }
                  ]
                },"dirs": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"kind": Database["public"]['Enums']["entity_kind"],"owner_id": string,"sort_order": number,"system": boolean,"system_key": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"owner_id"?: string,"sort_order"?: number,"system"?: boolean,"system_key"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"owner_id"?: string,"sort_order"?: number,"system"?: boolean,"system_key"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dirs_entity_fkey"
      columns: ["id","kind","owner_id"]
isOneToOne: false
      referencedRelation: "entities"
      referencedColumns: ["id","kind","owner_id"]
    }
                  ]
                },"entities": {
                  Row: {
                    "id": string,"kind": Database["public"]['Enums']["entity_kind"],"owner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"kind": Database["public"]['Enums']["entity_kind"],"owner_id"?: string
                  }
                  Update: {
                    "id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"owner_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"memos": {
                  Row: {
                    "body": string,"created_at": string,"deleted_at": string | null,"id": string,"kind": Database["public"]['Enums']["entity_kind"],"owner_id": string,"system": boolean,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"owner_id"?: string,"system"?: boolean,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"owner_id"?: string,"system"?: boolean,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memos_entity_fkey"
      columns: ["id","kind","owner_id"]
isOneToOne: false
      referencedRelation: "entities"
      referencedColumns: ["id","kind","owner_id"]
    }
                  ]
                },"rels": {
                  Row: {
                    "created_at": string,"from_id": string,"from_kind": Database["public"]['Enums']["entity_kind"],"id": string,"owner_id": string,"system": boolean,"to_id": string,"to_kind": Database["public"]['Enums']["entity_kind"],"type": Database["public"]['Enums']["rel_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_id": string,"from_kind": Database["public"]['Enums']["entity_kind"],"id"?: string,"owner_id"?: string,"system"?: boolean,"to_id": string,"to_kind": Database["public"]['Enums']["entity_kind"],"type": Database["public"]['Enums']["rel_type"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"from_id"?: string,"from_kind"?: Database["public"]['Enums']["entity_kind"],"id"?: string,"owner_id"?: string,"system"?: boolean,"to_id"?: string,"to_kind"?: Database["public"]['Enums']["entity_kind"],"type"?: Database["public"]['Enums']["rel_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rels_from_fkey"
      columns: ["from_id","from_kind","owner_id"]
isOneToOne: false
      referencedRelation: "entities"
      referencedColumns: ["id","kind","owner_id"]
    },{
      foreignKeyName: "rels_to_fkey"
      columns: ["to_id","to_kind","owner_id"]
isOneToOne: false
      referencedRelation: "entities"
      referencedColumns: ["id","kind","owner_id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "color": NonNullable<Json>,"created_at": string,"deleted_at": string | null,"description": string,"id": string,"kind": Database["public"]['Enums']["entity_kind"],"name": string,"owner_id": string,"system": boolean,"system_key": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"description"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"name": string,"owner_id"?: string,"system"?: boolean,"system_key"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "color"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"description"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["entity_kind"],"name"?: string,"owner_id"?: string,"system"?: boolean,"system_key"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tags_entity_fkey"
      columns: ["id","kind","owner_id"]
isOneToOne: false
      referencedRelation: "entities"
      referencedColumns: ["id","kind","owner_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "create_asset":
{ Args: { "id": string,"memo"?: string,"name": string,"parent": string }; Returns: {
              "created_at": string,
"deleted_at": string | null,
"ext": string,
"id": string,
"kind": Database["public"]['Enums']["entity_kind"],
"mime": string | null,
"name": string,
"owner_id": string,
"size": number,
"system": boolean,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "assets"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_dir":
{ Args: { "id"?: string,"parent"?: string,"sort_order"?: number,"title": string }; Returns: {
              "created_at": string,
"deleted_at": string | null,
"id": string,
"kind": Database["public"]['Enums']["entity_kind"],
"owner_id": string,
"sort_order": number,
"system": boolean,
"system_key": string | null,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "dirs"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_memo":
{ Args: { "body"?: string,"id"?: string,"parent": string,"title": string }; Returns: {
              "body": string,
"created_at": string,
"deleted_at": string | null,
"id": string,
"kind": Database["public"]['Enums']["entity_kind"],
"owner_id": string,
"system": boolean,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "memos"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_permanently":
{ Args: { "id": string }; Returns: (string)[]
                           },
"empty_trash":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"hydrate":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"move_entity":
{ Args: { "id": string,"new_parent": string }; Returns: {
              "created_at": string,
"from_id": string,
"from_kind": Database["public"]['Enums']["entity_kind"],
"id": string,
"owner_id": string,
"system": boolean,
"to_id": string,
"to_kind": Database["public"]['Enums']["entity_kind"],
"type": Database["public"]['Enums']["rel_type"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "rels"
        isOneToOne: true
        isSetofReturn: false
      } },
"orphaned_asset_files":
{ Args: { "older_than"?: string }; Returns: string[]
                           },
"search_memos":
{ Args: { "max_results"?: number,"q": string }; Returns: {
              "id": string,"rank": number,"snippet": string
            }[]
                           },
"trash":
{ Args: { "id": string }; Returns: (string)[]
                           }
          }
          Enums: {
            "entity_kind": "dir"|"memo"|"tag"|"asset","rel_type": "contains"|"tagged_as"|"attached"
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
            "entity_kind": ["dir", "memo", "tag", "asset"],"rel_type": ["contains", "tagged_as", "attached"]
          }
        }
} as const

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          record_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dealer_assignments: {
        Row: {
          assigned_at: string | null
          dealer_id: string
          employee_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          dealer_id: string
          employee_id: string
          id?: string
        }
        Update: {
          assigned_at?: string | null
          dealer_id?: string
          employee_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dealer_assignments_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dealer_assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dealers: {
        Row: {
          city: string | null
          code: string
          contact: string | null
          created_at: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          code: string
          contact?: string | null
          created_at?: string | null
          email?: string | null
          id: string
          name: string
          phone?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          city?: string | null
          code?: string
          contact?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      discussions: {
        Row: {
          created_at: string | null
          dealer_id: string
          id: string
          order_id: string | null
          scope: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dealer_id: string
          id: string
          order_id?: string | null
          scope: string
          title: string
        }
        Update: {
          created_at?: string | null
          dealer_id?: string
          id?: string
          order_id?: string | null
          scope?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussions_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiries: {
        Row: {
          created_at: string | null
          created_by: string | null
          dealer_id: string
          id: string
          overall_note: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          dealer_id: string
          id?: string
          overall_note?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          dealer_id?: string
          id?: string
          overall_note?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enquiries_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiry_items: {
        Row: {
          application_note: string | null
          enquiry_id: string
          id: string
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          application_note?: string | null
          enquiry_id: string
          id?: string
          product_id: string
          quantity: number
        }
        Update: {
          application_note?: string | null
          enquiry_id?: string
          id?: string
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "enquiry_items_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enquiry_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      followups: {
        Row: {
          created_at: string | null
          dealer_id: string | null
          due_date: string | null
          id: string
          owner_id: string | null
          owner_name: string | null
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dealer_id?: string | null
          due_date?: string | null
          id: string
          owner_id?: string | null
          owner_name?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          dealer_id?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          owner_name?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followups_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          attendees: string | null
          channel: string | null
          created_at: string | null
          created_by: string | null
          dealer_id: string
          id: string
          meeting_date: string
          next_action: string | null
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          attendees?: string | null
          channel?: string | null
          created_at?: string | null
          created_by?: string | null
          dealer_id: string
          id: string
          meeting_date: string
          next_action?: string | null
          summary?: string | null
        }
        Update: {
          attendees?: string | null
          channel?: string | null
          created_at?: string | null
          created_by?: string | null
          dealer_id?: string
          id?: string
          meeting_date?: string
          next_action?: string | null
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          author_name: string
          created_at: string | null
          discussion_id: string
          id: string
          message: string
          sender_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_name: string
          created_at?: string | null
          discussion_id: string
          id: string
          message: string
          sender_id?: string | null
        }
        Update: {
          author_name?: string
          created_at?: string | null
          discussion_id?: string
          id?: string
          message?: string
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_discussion_id_fkey"
            columns: ["discussion_id"]
            isOneToOne: false
            referencedRelation: "discussions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          audience: string
          created_at: string | null
          dealer_id: string | null
          id: string
          is_read: boolean | null
          path: string | null
          recipient_id: string | null
          title: string
          type: string | null
        }
        ComputedFields: never
        Insert: {
          audience: string
          created_at?: string | null
          dealer_id?: string | null
          id: string
          is_read?: boolean | null
          path?: string | null
          recipient_id?: string | null
          title: string
          type?: string | null
        }
        Update: {
          audience?: string
          created_at?: string | null
          dealer_id?: string | null
          id?: string
          is_read?: boolean | null
          path?: string | null
          recipient_id?: string | null
          title?: string
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          application_note: string | null
          id: string
          order_id: string
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          application_note?: string | null
          id?: string
          order_id: string
          product_id: string
          quantity: number
        }
        Update: {
          application_note?: string | null
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_updates: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          message: string
          order_id: string
          update_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          message: string
          order_id: string
          update_type?: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          message?: string
          order_id?: string
          update_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_updates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_updates_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          code: string
          commercial_approval: string | null
          commercial_stage: string | null
          commercial_updated_at: string | null
          commercial_updated_by: string | null
          converted_at: string | null
          converted_by: string | null
          converted_order_id: string | null
          created_at: string | null
          created_by: string | null
          dealer_id: string
          id: string
          order_date: string
          originating_request_id: string | null
          overall_note: string | null
          payment_status: string | null
          record_type: string
          source: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          commercial_approval?: string | null
          commercial_stage?: string | null
          commercial_updated_at?: string | null
          commercial_updated_by?: string | null
          converted_at?: string | null
          converted_by?: string | null
          converted_order_id?: string | null
          created_at?: string | null
          created_by?: string | null
          dealer_id: string
          id: string
          order_date: string
          originating_request_id?: string | null
          overall_note?: string | null
          payment_status?: string | null
          record_type: string
          source?: string | null
          status: string
          updated_at?: string | null
        }
        Update: {
          code?: string
          commercial_approval?: string | null
          commercial_stage?: string | null
          commercial_updated_at?: string | null
          commercial_updated_by?: string | null
          converted_at?: string | null
          converted_by?: string | null
          converted_order_id?: string | null
          created_at?: string | null
          created_by?: string | null
          dealer_id?: string
          id?: string
          order_date?: string
          originating_request_id?: string | null
          overall_note?: string | null
          payment_status?: string | null
          record_type?: string
          source?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_converted_by_fkey"
            columns: ["converted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_converted_order_id_fkey"
            columns: ["converted_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_originating_request_id_fkey"
            columns: ["originating_request_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean | null
          brand: string | null
          category: string | null
          configurable: boolean | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          reference: string
          series: string | null
          specs: Json | null
          tone: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          brand?: string | null
          category?: string | null
          configurable?: boolean | null
          created_at?: string | null
          description?: string | null
          id: string
          name: string
          reference: string
          series?: string | null
          specs?: Json | null
          tone?: string | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          brand?: string | null
          category?: string | null
          configurable?: boolean | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          reference?: string
          series?: string | null
          specs?: Json | null
          tone?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          dealer_id: string | null
          email: string
          full_name: string
          id: string
          is_active: boolean | null
          role: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dealer_id?: string | null
          email: string
          full_name: string
          id: string
          is_active?: boolean | null
          role: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          dealer_id?: string | null
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean | null
          role?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_items: {
        Row: {
          id: string
          order_item_id: string | null
          product_id: string
          quantity: number
          shipment_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_item_id?: string | null
          product_id: string
          quantity: number
          shipment_id: string
        }
        Update: {
          id?: string
          order_item_id?: string | null
          product_id?: string
          quantity?: number
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipment_items_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_items_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          actual_delivery: string | null
          actual_dispatch: string | null
          carrier: string | null
          code: string
          created_at: string | null
          estimated_delivery: string | null
          estimated_dispatch: string | null
          id: string
          order_id: string
          status: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          actual_delivery?: string | null
          actual_dispatch?: string | null
          carrier?: string | null
          code: string
          created_at?: string | null
          estimated_delivery?: string | null
          estimated_dispatch?: string | null
          id: string
          order_id: string
          status: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          actual_delivery?: string | null
          actual_dispatch?: string | null
          carrier?: string | null
          code?: string
          created_at?: string | null
          estimated_delivery?: string | null
          estimated_dispatch?: string | null
          id?: string
          order_id?: string
          status?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      warranty_tickets: {
        Row: {
          approver: string | null
          category: string | null
          code: string
          created_at: string | null
          created_by: string | null
          dealer_id: string
          description: string | null
          eligibility: string | null
          id: string
          order_id: string | null
          product_id: string
          reason: string | null
          status: string
          ticket_date: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          approver?: string | null
          category?: string | null
          code: string
          created_at?: string | null
          created_by?: string | null
          dealer_id: string
          description?: string | null
          eligibility?: string | null
          id: string
          order_id?: string | null
          product_id: string
          reason?: string | null
          status: string
          ticket_date: string
          updated_at?: string | null
        }
        Update: {
          approver?: string | null
          category?: string | null
          code?: string
          created_at?: string | null
          created_by?: string | null
          dealer_id?: string
          description?: string | null
          eligibility?: string | null
          id?: string
          order_id?: string | null
          product_id?: string
          reason?: string | null
          status?: string
          ticket_date?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "warranty_tickets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warranty_tickets_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warranty_tickets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warranty_tickets_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      warranty_updates: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          message: string
          ticket_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          message: string
          ticket_id: string
          visibility: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          message?: string
          ticket_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "warranty_updates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warranty_updates_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "warranty_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_user_role: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

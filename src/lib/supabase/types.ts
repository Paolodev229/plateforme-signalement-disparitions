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
      abonnements_zone: {
        Row: {
          commune_id: number
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          commune_id: number
          created_at?: string
          profile_id: string
        }
        Update: {
          commune_id?: number
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "abonnements_zone_commune_id_fkey"
            columns: ["commune_id"]
            isOneToOne: false
            referencedRelation: "communes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abonnements_zone_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      avis: {
        Row: {
          age: number | null
          code: string
          commissariat_id: string | null
          commune_id: number
          confiance: Database["public"]["Enums"]["niveau_confiance"]
          confiance_avant_verification:
            | Database["public"]["Enums"]["niveau_confiance"]
            | null
          created_at: string
          departement: string
          description: string | null
          description_audio_path: string | null
          diffusable_medias: boolean
          disparu_le: string
          fictif: boolean
          id: string
          lieu_texte: string
          nom_affiche: string
          photo_archivee: boolean
          photo_path: string | null
          photo_reduites: boolean
          retrouve_le: string | null
          sexe: Database["public"]["Enums"]["sexe"] | null
          statut: Database["public"]["Enums"]["statut_avis"]
          updated_at: string
          verifie_le: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          code: string
          commissariat_id?: string | null
          commune_id: number
          confiance?: Database["public"]["Enums"]["niveau_confiance"]
          confiance_avant_verification?:
            | Database["public"]["Enums"]["niveau_confiance"]
            | null
          created_at?: string
          departement: string
          description?: string | null
          description_audio_path?: string | null
          diffusable_medias?: boolean
          disparu_le: string
          fictif?: boolean
          id?: string
          lieu_texte: string
          nom_affiche: string
          photo_archivee?: boolean
          photo_path?: string | null
          photo_reduites?: boolean
          retrouve_le?: string | null
          sexe?: Database["public"]["Enums"]["sexe"] | null
          statut?: Database["public"]["Enums"]["statut_avis"]
          updated_at?: string
          verifie_le?: string | null
        }
        Update: {
          age?: number | null
          code?: string
          commissariat_id?: string | null
          commune_id?: number
          confiance?: Database["public"]["Enums"]["niveau_confiance"]
          confiance_avant_verification?:
            | Database["public"]["Enums"]["niveau_confiance"]
            | null
          created_at?: string
          departement?: string
          description?: string | null
          description_audio_path?: string | null
          diffusable_medias?: boolean
          disparu_le?: string
          fictif?: boolean
          id?: string
          lieu_texte?: string
          nom_affiche?: string
          photo_archivee?: boolean
          photo_path?: string | null
          photo_reduites?: boolean
          retrouve_le?: string | null
          sexe?: Database["public"]["Enums"]["sexe"] | null
          statut?: Database["public"]["Enums"]["statut_avis"]
          updated_at?: string
          verifie_le?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avis_commissariat_id_fkey"
            columns: ["commissariat_id"]
            isOneToOne: false
            referencedRelation: "commissariats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avis_commune_id_fkey"
            columns: ["commune_id"]
            isOneToOne: false
            referencedRelation: "communes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avis_departement_fkey"
            columns: ["departement"]
            isOneToOne: false
            referencedRelation: "departements"
            referencedColumns: ["code"]
          },
        ]
      }
      avis_prive: {
        Row: {
          avis_id: string
          created_at: string
          declarant_id: string
          lien_declarant: Database["public"]["Enums"]["lien_personne"]
          relance_photo_le: string | null
          telephone_contact: string | null
        }
        ComputedFields: never
        Insert: {
          avis_id: string
          created_at?: string
          declarant_id: string
          lien_declarant: Database["public"]["Enums"]["lien_personne"]
          relance_photo_le?: string | null
          telephone_contact?: string | null
        }
        Update: {
          avis_id?: string
          created_at?: string
          declarant_id?: string
          lien_declarant?: Database["public"]["Enums"]["lien_personne"]
          relance_photo_le?: string | null
          telephone_contact?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avis_prive_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: true
            referencedRelation: "avis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avis_prive_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: true
            referencedRelation: "avis_affichage"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avis_prive_declarant_id_fkey"
            columns: ["declarant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commissariats: {
        Row: {
          actif: boolean
          commune_id: number
          created_at: string
          id: string
          nom: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          commune_id: number
          created_at?: string
          id?: string
          nom: string
        }
        Update: {
          actif?: boolean
          commune_id?: number
          created_at?: string
          id?: string
          nom?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissariats_commune_id_fkey"
            columns: ["commune_id"]
            isOneToOne: false
            referencedRelation: "communes"
            referencedColumns: ["id"]
          },
        ]
      }
      communes: {
        Row: {
          departement: string
          id: number
          nom: string
        }
        ComputedFields: never
        Insert: {
          departement: string
          id?: never
          nom: string
        }
        Update: {
          departement?: string
          id?: never
          nom?: string
        }
        Relationships: [
          {
            foreignKeyName: "communes_departement_fkey"
            columns: ["departement"]
            isOneToOne: false
            referencedRelation: "departements"
            referencedColumns: ["code"]
          },
        ]
      }
      departements: {
        Row: {
          code: string
          nom: string
        }
        ComputedFields: never
        Insert: {
          code: string
          nom: string
        }
        Update: {
          code?: string
          nom?: string
        }
        Relationships: []
      }
      informations: {
        Row: {
          anonyme: boolean
          audio_path: string | null
          auteur_id: string
          avis_id: string
          created_at: string
          id: string
          lieu_texte: string | null
          lue_le: string | null
          rappel_accepte: boolean
          telephone_rappel: string | null
          texte: string | null
        }
        ComputedFields: never
        Insert: {
          anonyme?: boolean
          audio_path?: string | null
          auteur_id?: string
          avis_id: string
          created_at?: string
          id?: string
          lieu_texte?: string | null
          lue_le?: string | null
          rappel_accepte?: boolean
          telephone_rappel?: string | null
          texte?: string | null
        }
        Update: {
          anonyme?: boolean
          audio_path?: string | null
          auteur_id?: string
          avis_id?: string
          created_at?: string
          id?: string
          lieu_texte?: string | null
          lue_le?: string | null
          rappel_accepte?: boolean
          telephone_rappel?: string | null
          texte?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "informations_auteur_id_fkey"
            columns: ["auteur_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "informations_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "informations_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis_affichage"
            referencedColumns: ["id"]
          },
        ]
      }
      journal: {
        Row: {
          acteur_id: string | null
          action: Database["public"]["Enums"]["action_journal"]
          avis_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: number
        }
        ComputedFields: never
        Insert: {
          acteur_id?: string | null
          action: Database["public"]["Enums"]["action_journal"]
          avis_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
        }
        Update: {
          acteur_id?: string | null
          action?: Database["public"]["Enums"]["action_journal"]
          avis_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "journal_acteur_id_fkey"
            columns: ["acteur_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis_affichage"
            referencedColumns: ["id"]
          },
        ]
      }
      parametres: {
        Row: {
          cle: string
          description: string
          public: boolean
          updated_at: string
          valeur: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cle: string
          description: string
          public?: boolean
          updated_at?: string
          valeur: NonNullable<Json>
        }
        Update: {
          cle?: string
          description?: string
          public?: boolean
          updated_at?: string
          valeur?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          banni: boolean
          banni_le: string | null
          commissariat_id: string | null
          created_at: string
          email: string | null
          id: string
          role: Database["public"]["Enums"]["role_utilisateur"]
          telephone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banni?: boolean
          banni_le?: string | null
          commissariat_id?: string | null
          created_at?: string
          email?: string | null
          id: string
          role?: Database["public"]["Enums"]["role_utilisateur"]
          telephone?: string | null
          updated_at?: string
        }
        Update: {
          banni?: boolean
          banni_le?: string | null
          commissariat_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          role?: Database["public"]["Enums"]["role_utilisateur"]
          telephone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_commissariat_id_fkey"
            columns: ["commissariat_id"]
            isOneToOne: false
            referencedRelation: "commissariats"
            referencedColumns: ["id"]
          },
        ]
      }
      signalements: {
        Row: {
          auteur_id: string
          avis_id: string
          commentaire: string | null
          created_at: string
          id: string
          information_id: string | null
          motif: Database["public"]["Enums"]["motif_signalement"]
          statut: Database["public"]["Enums"]["statut_signalement"]
          traite_le: string | null
          traite_par: string | null
        }
        ComputedFields: never
        Insert: {
          auteur_id?: string
          avis_id: string
          commentaire?: string | null
          created_at?: string
          id?: string
          information_id?: string | null
          motif: Database["public"]["Enums"]["motif_signalement"]
          statut?: Database["public"]["Enums"]["statut_signalement"]
          traite_le?: string | null
          traite_par?: string | null
        }
        Update: {
          auteur_id?: string
          avis_id?: string
          commentaire?: string | null
          created_at?: string
          id?: string
          information_id?: string | null
          motif?: Database["public"]["Enums"]["motif_signalement"]
          statut?: Database["public"]["Enums"]["statut_signalement"]
          traite_le?: string | null
          traite_par?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signalements_auteur_id_fkey"
            columns: ["auteur_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signalements_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signalements_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis_affichage"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signalements_information_id_fkey"
            columns: ["information_id"]
            isOneToOne: false
            referencedRelation: "informations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signalements_traite_par_fkey"
            columns: ["traite_par"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      taches_fichiers: {
        Row: {
          a_faire_le: string
          annule_le: string | null
          avis_id: string
          created_at: string
          erreur: string | null
          fait_le: string | null
          id: number
          tache: Database["public"]["Enums"]["tache_fichier"]
          tentatives: number
        }
        ComputedFields: never
        Insert: {
          a_faire_le?: string
          annule_le?: string | null
          avis_id: string
          created_at?: string
          erreur?: string | null
          fait_le?: string | null
          id?: never
          tache: Database["public"]["Enums"]["tache_fichier"]
          tentatives?: number
        }
        Update: {
          a_faire_le?: string
          annule_le?: string | null
          avis_id?: string
          created_at?: string
          erreur?: string | null
          fait_le?: string | null
          id?: never
          tache?: Database["public"]["Enums"]["tache_fichier"]
          tentatives?: number
        }
        Relationships: [
          {
            foreignKeyName: "taches_fichiers_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "taches_fichiers_avis_id_fkey"
            columns: ["avis_id"]
            isOneToOne: false
            referencedRelation: "avis_affichage"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      avis_affichage: {
        Row: {
          age: number | null
          code: string | null
          commissariat_nom: string | null
          commune_id: number | null
          commune_nom: string | null
          confiance: Database["public"]["Enums"]["niveau_confiance"] | null
          created_at: string | null
          departement: string | null
          departement_nom: string | null
          description: string | null
          description_audio_path: string | null
          disparu_le: string | null
          fictif: boolean | null
          id: string | null
          lieu_texte: string | null
          nom_affiche: string | null
          photo_path: string | null
          photo_reduites: boolean | null
          recherche: string | null
          retrouve_le: string | null
          sexe: Database["public"]["Enums"]["sexe"] | null
          statut: Database["public"]["Enums"]["statut_avis"] | null
          verifie_le: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "avis_commune_id_fkey"
            columns: ["commune_id"]
            isOneToOne: false
            referencedRelation: "communes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avis_departement_fkey"
            columns: ["departement"]
            isOneToOne: false
            referencedRelation: "departements"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Functions: {
      ajouter_photo: {
        Args: { p_avis: string; p_photo_path: string }
        Returns: undefined
      }
      bannir: {
        Args: { p_banni?: boolean; p_motif?: string; p_profile: string }
        Returns: undefined
      }
      demander_verification: {
        Args: { p_avis: string; p_commissariat: string }
        Returns: undefined
      }
      envoyer_sms: { Args: { evenement: Json }; Returns: Json }
      fichiers_avis_orphelins: {
        Args: { p_limite?: number }
        Returns: string[]
      }
      hook_avant_creation_compte: { Args: { event: Json }; Returns: Json }
      marquer_retrouve: { Args: { p_avis: string }; Returns: undefined }
      publier_avis: {
        Args: {
          p_age: number
          p_commune_id: number
          p_departement: string
          p_description?: string
          p_description_audio_path?: string
          p_disparu_le: string
          p_lien: Database["public"]["Enums"]["lien_personne"]
          p_lieu_texte: string
          p_nom_affiche: string
          p_photo_path?: string
          p_sexe: Database["public"]["Enums"]["sexe"]
          p_telephone_contact?: string
        }
        Returns: {
          age: number | null
          code: string
          commissariat_id: string | null
          commune_id: number
          confiance: Database["public"]["Enums"]["niveau_confiance"]
          confiance_avant_verification:
            | Database["public"]["Enums"]["niveau_confiance"]
            | null
          created_at: string
          departement: string
          description: string | null
          description_audio_path: string | null
          diffusable_medias: boolean
          disparu_le: string
          fictif: boolean
          id: string
          lieu_texte: string
          nom_affiche: string
          photo_archivee: boolean
          photo_path: string | null
          photo_reduites: boolean
          retrouve_le: string | null
          sexe: Database["public"]["Enums"]["sexe"] | null
          statut: Database["public"]["Enums"]["statut_avis"]
          updated_at: string
          verifie_le: string | null
        }
        SetofOptions: {
          from: "*"
          to: "avis"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refuser_verification: {
        Args: { p_avis: string; p_motif: string }
        Returns: undefined
      }
      remettre_en_ligne: { Args: { p_avis: string }; Returns: undefined }
      retirer_avis: {
        Args: { p_avis: string; p_motif: string }
        Returns: undefined
      }
      signaler_information: {
        Args: {
          p_commentaire?: string
          p_information: string
          p_motif: Database["public"]["Enums"]["motif_signalement"]
        }
        Returns: undefined
      }
      telephone_declarant: { Args: { p_avis: string }; Returns: string }
      telephone_temoin: { Args: { p_information: string }; Returns: string }
      traiter_signalement: {
        Args: {
          p_bannir_declarant?: boolean
          p_decision: Database["public"]["Enums"]["statut_signalement"]
          p_motif?: string
          p_signalement: string
        }
        Returns: undefined
      }
      traiter_signalement_information: {
        Args: {
          p_bannir_auteur?: boolean
          p_decision: Database["public"]["Enums"]["statut_signalement"]
          p_motif?: string
          p_signalement: string
        }
        Returns: undefined
      }
      traiter_signalements_avis: {
        Args: {
          p_avis: string
          p_bannir_declarant?: boolean
          p_decision: Database["public"]["Enums"]["statut_signalement"]
          p_motif?: string
        }
        Returns: number
      }
      valider_verification: {
        Args: { p_avis: string; p_controles?: Json }
        Returns: undefined
      }
    }
    Enums: {
      action_journal:
        | "publication"
        | "modification"
        | "demande_verification"
        | "verification"
        | "verification_refusee"
        | "retrait"
        | "remise_en_ligne"
        | "retrouve"
        | "signalement_traite"
        | "bannissement"
        | "telephone_temoin_consulte"
        | "telephone_declarant_consulte"
      lien_personne:
        | "parent"
        | "enfant"
        | "conjoint"
        | "frere_soeur"
        | "autre_famille"
        | "ami"
        | "voisin"
        | "autre"
      motif_signalement:
        | "faux_avis"
        | "harcelement"
        | "demande_argent"
        | "autre"
      niveau_confiance:
        | "proche"
        | "confirme"
        | "verification_demandee"
        | "verifie_police"
      role_utilisateur: "public" | "moderateur" | "commissariat" | "admin"
      sexe: "feminin" | "masculin"
      statut_avis: "recherche" | "retrouve" | "retire"
      statut_signalement:
        | "nouveau"
        | "garde_en_ligne"
        | "avis_retire"
        | "transmis_inf"
      tache_fichier: "archiver" | "restaurer" | "retirer_photo_retrouve"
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
    Enums: {
      action_journal: [
        "publication",
        "modification",
        "demande_verification",
        "verification",
        "verification_refusee",
        "retrait",
        "remise_en_ligne",
        "retrouve",
        "signalement_traite",
        "bannissement",
        "telephone_temoin_consulte",
        "telephone_declarant_consulte",
      ],
      lien_personne: [
        "parent",
        "enfant",
        "conjoint",
        "frere_soeur",
        "autre_famille",
        "ami",
        "voisin",
        "autre",
      ],
      motif_signalement: [
        "faux_avis",
        "harcelement",
        "demande_argent",
        "autre",
      ],
      niveau_confiance: [
        "proche",
        "confirme",
        "verification_demandee",
        "verifie_police",
      ],
      role_utilisateur: ["public", "moderateur", "commissariat", "admin"],
      sexe: ["feminin", "masculin"],
      statut_avis: ["recherche", "retrouve", "retire"],
      statut_signalement: [
        "nouveau",
        "garde_en_ligne",
        "avis_retire",
        "transmis_inf",
      ],
      tache_fichier: ["archiver", "restaurer", "retirer_photo_retrouve"],
    },
  },
} as const

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";

export async function GET(request: NextRequest) {
  try {
    await verifyFirebaseToken(request);

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() || "";
    const categorySlug = searchParams.get("category")?.trim() || "";

    const supabase = getSupabaseAdmin();

    const { data: categories, error: catError } = await supabase
      .from("skill_categories")
      .select("id, name, slug")
      .order("name", { ascending: true });

    if (catError) {
      return NextResponse.json(
        { error: "Failed to load skill categories." },
        { status: 500 }
      );
    }

    let skillsQuery = supabase
      .from("skills")
      .select(
        "id, name, normalized_name, category_id, description, skill_categories!inner(id, name, slug)"
      )
      .order("name", { ascending: true })
      .limit(100);

    if (query) {
      skillsQuery = skillsQuery.ilike("name", `%${query}%`);
    }

    if (categorySlug && categorySlug !== "all") {
      skillsQuery = skillsQuery.eq("skill_categories.slug", categorySlug);
    }

    const { data: rawSkills, error: skillsError } = await skillsQuery;

    if (skillsError) {
      return NextResponse.json(
        { error: "Failed to search skill catalogue." },
        { status: 500 }
      );
    }

    const skills = (rawSkills || []).map((row) => {
      const cat = Array.isArray(row.skill_categories)
        ? row.skill_categories[0]
        : row.skill_categories;
      return {
        id: row.id,
        name: row.name,
        normalized_name: row.normalized_name,
        category_id: row.category_id,
        description: row.description,
        category: cat || null,
      };
    });

    return NextResponse.json({
      categories: categories || [],
      skills,
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error querying skills." },
      { status: 500 }
    );
  }
}

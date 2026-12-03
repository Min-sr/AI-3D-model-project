"""
Automated verification suite for Phase 3: Mathematical Size Advisor (Top/Bottom/Set/Guardrails) & 3D Try-On.

Chạy từ thư mục backend/:
    .\venv\Scripts\python.exe -m unittest -v tests.test_phase3_tryon
"""

from __future__ import annotations

import unittest
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.api.v1.endpoints.ai_client import SizeAdviceRequest, size_advice_endpoint
from app.api.v1.endpoints.products import _infer_gender_from_category, update_product_3d_config
from app.core.config import settings
from app.models.product import Category, Product, ProductVariant
from app.models.user import User
from app.schemas.product import (
    AvatarPosePayload,
    GarmentTransformConfig,
    GlbConfigPayload,
    Product3dConfigUpdate,
    Vector3Config,
)
from app.services.size_advisor import (
    calculate_bmi,
    recommend_set_size,
    recommend_size_from_rows,
    validate_size_chart_rows,
)

TOP_CHART = [
    {"size": "XS", "height_min": 152, "height_max": 160, "weight_min": 40, "weight_max": 48, "chest_min": 78, "chest_max": 82},
    {"size": "S", "height_min": 158, "height_max": 166, "weight_min": 48, "weight_max": 54, "chest_min": 82, "chest_max": 86},
    {"size": "M", "height_min": 165, "height_max": 173, "weight_min": 54, "weight_max": 64, "chest_min": 90, "chest_max": 94},
    {"size": "L", "height_min": 170, "height_max": 178, "weight_min": 64, "weight_max": 74, "chest_min": 98, "chest_max": 102},
    {"size": "XL", "height_min": 175, "height_max": 183, "weight_min": 74, "weight_max": 84, "chest_min": 104, "chest_max": 108},
    {"size": "XXL", "height_min": 180, "height_max": 190, "weight_min": 84, "weight_max": 94, "chest_min": 110, "chest_max": 114},
]

BOTTOM_CHART = [
    {"size": "XS", "height_min": 155, "height_max": 162, "weight_min": 38, "weight_max": 44, "waist_min": 58, "waist_max": 62, "hip_min": 80, "hip_max": 84},
    {"size": "S", "height_min": 156, "height_max": 164, "weight_min": 45, "weight_max": 53, "waist_min": 64, "waist_max": 68, "hip_min": 86, "hip_max": 90},
    {"size": "M", "height_min": 162, "height_max": 170, "weight_min": 53, "weight_max": 61, "waist_min": 69, "waist_max": 73, "hip_min": 91, "hip_max": 95},
    {"size": "L", "height_min": 168, "height_max": 176, "weight_min": 61, "weight_max": 71, "waist_min": 75, "waist_max": 81, "hip_min": 96, "hip_max": 102},
]


class Phase3SizeAdvisorUnitTests(unittest.TestCase):
    def test_bmi_calculation(self):
        self.assertEqual(calculate_bmi(168, 58), 20.5)
        self.assertEqual(calculate_bmi(140, 60), 30.6)
        self.assertIsNone(calculate_bmi(None, 58))

    def test_worked_example_1_top_only_hw(self):
        # Ví dụ 1 (Áo - TH1): H=170, W=65, fitPref="Vừa vặn" -> Size M
        res = recommend_size_from_rows(
            TOP_CHART, height_cm=170, weight_kg=65, fit_pref="Vừa vặn", product_type="TOP"
        )
        self.assertIsNotNone(res)
        assert res is not None
        self.assertEqual(res["recommended_size"], "M")
        self.assertAlmostEqual(res["b_chuan"], round(80 + ((112 - 80) / (89 - 44)) * (65 - 44) - 0.05 * (170 - 156), 1))
        self.assertEqual(res["size_fits"]["S"]["fit_level"], "tight")
        self.assertEqual(res["size_fits"]["L"]["fit_level"], "loose")

    def test_worked_example_2_top_with_chest_and_ignores_waist_hip(self):
        # Ví dụ 2 (Áo - TH2): H=170, W=65, B_thuc=95, fitPref="Thoải mái" -> B_muc_tieu=97 -> L
        # Đồng thời kiểm tra Áo bỏ qua E_thuc, P_thuc nếu khách nhập nhầm
        res = recommend_size_from_rows(
            TOP_CHART,
            height_cm=170,
            weight_kg=65,
            chest_cm=95,
            waist_cm=99,
            hip_cm=125,
            fit_pref="Thoải mái",
            product_type="TOP",
        )
        self.assertIsNotNone(res)
        assert res is not None
        self.assertEqual(res["b_chuan"], 95.0)
        self.assertEqual(res["b_muc_tieu"], 97.0)
        self.assertEqual(res["recommended_size"], "L")

    def test_top_tie_breaker_rule(self):
        # S mid = 84, M mid = 92 -> tâm ở giữa = 88 (B_chuan = 89, Vừa vặn -1 = 88)
        res_fit = recommend_size_from_rows(
            TOP_CHART, height_cm=165, weight_kg=55, chest_cm=89, fit_pref="Vừa vặn", product_type="TOP"
        )
        # B_chuan = 86, Thoải mái +2 = 88 -> cách đều S(84) và M(92) 4.00cm -> chọn size lớn hơn (M)
        res_relaxed = recommend_size_from_rows(
            TOP_CHART, height_cm=165, weight_kg=55, chest_cm=86, fit_pref="Thoải mái", product_type="TOP"
        )
        assert res_fit is not None and res_relaxed is not None
        self.assertEqual(res_fit["recommended_size"], "S")
        self.assertEqual(res_relaxed["recommended_size"], "M")

    def test_top_bmi_over_24_compensation_and_height_warning(self):
        # H=145, W=65 -> BMI = 30.9 (> 24) -> cộng bù (30.9 - 24)*0.5; H < hMin -> cảnh báo dài qua mông
        res = recommend_size_from_rows(
            TOP_CHART, height_cm=145, weight_kg=65, fit_pref="Vừa vặn", product_type="TOP"
        )
        assert res is not None
        self.assertGreater(res["bmi"], 24.0)
        self.assertAlmostEqual(res["b_chuan"], round(res["b_tho"] + (res["bmi"] - 24.0) * 0.5, 1))
        self.assertIn("Áo có thể dài qua mông", res["warning"] or "")

    def test_bottom_bottleneck_and_partial_inputs(self):
        # Ví dụ 3 (Quần - TH2: chỉ nhập Eo=68, B_thuc=110 bị bỏ qua)
        res_only_waist = recommend_size_from_rows(
            BOTTOM_CHART,
            height_cm=165,
            weight_kg=55,
            chest_cm=110,
            waist_cm=68,
            fit_pref="Vừa vặn",
            product_type="BOTTOM",
        )
        assert res_only_waist is not None
        self.assertEqual(res_only_waist["e_chuan"], 68.0)
        self.assertIsNotNone(res_only_waist["p_chuan"])

        # Bottleneck rule: Eo vừa S (66), Hông vừa L (99) -> max(S, L) = L
        res_bottleneck = recommend_size_from_rows(
            BOTTOM_CHART,
            height_cm=165,
            weight_kg=58,
            waist_cm=67,
            hip_cm=100,
            fit_pref="Vừa vặn",
            product_type="BOTTOM",
        )
        assert res_bottleneck is not None
        self.assertEqual(res_bottleneck["size_eo"], "S")
        self.assertEqual(res_bottleneck["size_hong"], "L")
        self.assertEqual(res_bottleneck["recommended_size"], "L")

        # Rất rộng trên Quần dùng +5 (không phải +6)
        res_loose = recommend_size_from_rows(
            BOTTOM_CHART,
            height_cm=165,
            weight_kg=55,
            waist_cm=68,
            hip_cm=90,
            fit_pref="Rất rộng",
            product_type="BOTTOM",
        )
        assert res_loose is not None
        self.assertEqual(res_loose["e_muc_tieu"], 73.0)
        self.assertEqual(res_loose["p_muc_tieu"], 95.0)

    def test_guardrails_freesize_zero_div_and_ceiling(self):
        # Guardrail 1: Freesize
        free_chart = [
            {"size": "F", "height_min": 150, "height_max": 168, "weight_min": 42, "weight_max": 60, "chest_min": 78, "chest_max": 92}
        ]
        res_free = recommend_size_from_rows(free_chart, height_cm=170, weight_kg=65, chest_cm=96)
        assert res_free is not None
        self.assertEqual(res_free["recommended_size"], "F")
        self.assertEqual(res_free["warning_level"], "danger")

        # Guardrail 2: Chống chia cho 0 & Validation Admin W_max > W_min
        dup_weight_chart = [
            {"size": "S", "weight_min": 50, "weight_max": 60, "chest_min": 80, "chest_max": 86},
            {"size": "M", "weight_min": 50, "weight_max": 60, "chest_min": 86, "chest_max": 92},
        ]
        res_dup = recommend_size_from_rows(dup_weight_chart, height_cm=165, weight_kg=55)
        assert res_dup is not None
        self.assertIn("k = 0", res_dup["warning"] or "")
        self.assertTrue(validate_size_chart_rows(dup_weight_chart))
        self.assertTrue(
            validate_size_chart_rows([{"size": "S", "weight_min": 60, "weight_max": 50}])
        )
        dup_adjacent_chest = [
            {"size": "S", "weight_min": 45, "weight_max": 52, "chest_min": 80, "chest_max": 86},
            {"size": "M", "weight_min": 52, "weight_max": 60, "chest_min": 80, "chest_max": 86},
            {"size": "L", "weight_min": 60, "weight_max": 70, "chest_min": 92, "chest_max": 98},
        ]
        self.assertTrue(validate_size_chart_rows(dup_adjacent_chest))
        self.assertEqual(validate_size_chart_rows(TOP_CHART), [])
        self.assertEqual(validate_size_chart_rows(BOTTOM_CHART), [])

        res_over = recommend_size_from_rows(
            TOP_CHART, height_cm=182, weight_kg=95, chest_cm=120, fit_pref="Vừa vặn", product_type="TOP"
        )
        assert res_over is not None
        self.assertEqual(res_over["recommended_size"], "XXL")
        self.assertEqual(res_over["warning_level"], "danger")
        self.assertEqual(res_over["fit_level"], "tight")
        self.assertIn("vượt quá size lớn nhất", res_over["warning"] or "")

        res_under = recommend_size_from_rows(
            TOP_CHART, height_cm=154, weight_kg=41, chest_cm=70, fit_pref="Vừa vặn", product_type="TOP"
        )
        assert res_under is not None
        self.assertEqual(res_under["recommended_size"], "XS")
        self.assertEqual(res_under["warning_level"], "warning")
        self.assertEqual(res_under["fit_level"], "loose")
        self.assertEqual(res_under["fit_status"], "Rộng")
        self.assertIn("nhỏ hơn chuẩn tối thiểu", res_under["warning"] or "")

        res_max_loose = recommend_size_from_rows(
            TOP_CHART, height_cm=184, weight_kg=88, chest_cm=110, fit_pref="Rất rộng", product_type="TOP"
        )
        assert res_max_loose is not None
        self.assertEqual(res_max_loose["recommended_size"], "XXL")
        self.assertIn("size lớn nhất", res_max_loose["warning"] or "")

    def test_set_module_independent_and_merge_rules(self):
        res_same = recommend_set_size(
            TOP_CHART,
            BOTTOM_CHART,
            height_cm=160,
            weight_kg=50,
            b_thuc=85,
            e_thuc=66,
            p_thuc=88,
            fit_pref="Vừa vặn",
        )
        assert res_same is not None
        self.assertEqual(res_same["size_ao"], "S")
        self.assertEqual(res_same["size_quan"], "S")
        self.assertEqual(res_same["recommended_size"], "S")

        res_diff_1 = recommend_set_size(
            TOP_CHART,
            BOTTOM_CHART,
            height_cm=165,
            weight_kg=60,
            b_thuc=92,
            e_thuc=71,
            p_thuc=99,
            fit_pref="Vừa vặn",
        )
        assert res_diff_1 is not None
        self.assertEqual(res_diff_1["size_ao"], "M")
        self.assertEqual(res_diff_1["size_quan"], "L")
        self.assertEqual(res_diff_1["recommended_size"], "L")
        self.assertEqual(res_diff_1["warning_level"], "warning")

        res_diff_2 = recommend_set_size(
            TOP_CHART,
            BOTTOM_CHART,
            height_cm=165,
            weight_kg=55,
            b_thuc=85,
            e_thuc=78,
            p_thuc=100,
            fit_pref="Vừa vặn",
        )
        assert res_diff_2 is not None
        self.assertEqual(res_diff_2["size_ao"], "S")
        self.assertEqual(res_diff_2["size_quan"], "L")
        self.assertTrue(res_diff_2["needs_direct_try"])
        self.assertEqual(res_diff_2["warning_level"], "danger")

        res_missing_bottom_cols = recommend_set_size(
            TOP_CHART,
            None,
            height_cm=165,
            weight_kg=58,
        )
        assert res_missing_bottom_cols is not None
        self.assertIn("Admin vui lòng bổ sung", res_missing_bottom_cols["warning"] or "")

    def test_reconcile_available_sizes_when_ideal_missing(self):
        res_loose = recommend_size_from_rows(
            TOP_CHART,
            height_cm=155,
            weight_kg=42,
            fit_pref="Vừa vặn",
            product_type="TOP",
            available_sizes=["M"],
        )
        assert res_loose is not None
        self.assertEqual(res_loose["ideal_size"], "XS")
        self.assertEqual(res_loose["recommended_size"], "M")
        self.assertFalse(res_loose["recommended_size_exists"])
        self.assertEqual(res_loose["available_sizes"], ["M"])
        self.assertEqual(res_loose["fit_level"], "loose")
        self.assertEqual(res_loose["fit_status"], "Rộng")
        self.assertIn("XS", res_loose["fit_reason"])
        self.assertIn("M", res_loose["fit_reason"])

        res_tight = recommend_size_from_rows(
            TOP_CHART,
            height_cm=178,
            weight_kg=78,
            chest_cm=106,
            fit_pref="Vừa vặn",
            product_type="TOP",
            available_sizes=["S"],
        )
        assert res_tight is not None
        self.assertEqual(res_tight["ideal_size"], "XL")
        self.assertEqual(res_tight["recommended_size"], "S")
        self.assertFalse(res_tight["recommended_size_exists"])
        self.assertEqual(res_tight["fit_level"], "tight")
        self.assertEqual(res_tight["fit_status"], "Chật")
        self.assertEqual(res_tight["warning_level"], "danger")

        res_exists = recommend_size_from_rows(
            TOP_CHART,
            height_cm=155,
            weight_kg=42,
            fit_pref="Vừa vặn",
            product_type="TOP",
            available_sizes=["XS", "M"],
        )
        assert res_exists is not None
        self.assertEqual(res_exists["ideal_size"], "XS")
        self.assertEqual(res_exists["recommended_size"], "XS")
        self.assertTrue(res_exists["recommended_size_exists"])

    def test_fit_status_respects_fit_pref_and_single_metric_warning(self):
        res_relaxed = recommend_size_from_rows(
            TOP_CHART, height_cm=170, weight_kg=65, chest_cm=95, fit_pref="Thoải mái", product_type="TOP"
        )
        res_oversize = recommend_size_from_rows(
            TOP_CHART, height_cm=170, weight_kg=65, chest_cm=95, fit_pref="Rất rộng", product_type="TOP"
        )
        assert res_relaxed is not None and res_oversize is not None
        self.assertEqual(res_relaxed["fit_status"], "Thoải mái")
        self.assertEqual(res_oversize["fit_status"], "Rộng thoải mái")

        res_height_only = recommend_size_from_rows(
            TOP_CHART, height_cm=180, weight_kg=None, fit_pref="Vừa vặn", product_type="TOP"
        )
        self.assertIsNone(res_height_only)

        res_hw_missing_with_chest = recommend_size_from_rows(
            TOP_CHART, height_cm=178, weight_kg=None, chest_cm=99, fit_pref="Vừa vặn", product_type="TOP"
        )
        assert res_hw_missing_with_chest is not None
        self.assertIsNone(res_hw_missing_with_chest["bmi"])
        self.assertEqual(res_hw_missing_with_chest["recommended_size"], "L")
        self.assertEqual(res_hw_missing_with_chest["warning_level"], "warning")
        self.assertIn("số đo vòng", res_hw_missing_with_chest["warning"] or "")


class Phase3EndpointAsyncTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.test_engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)

    async def asyncTearDown(self) -> None:
        await self.test_engine.dispose()

    async def test_size_advice_endpoint_with_fit_pref_and_bottom_type(self):
        async with AsyncSession(self.test_engine) as db:
            res = await size_advice_endpoint(
                SizeAdviceRequest(
                    height_cm=165,
                    weight_kg=55,
                    waist_cm=76,
                    hip_cm=99,
                    fit_pref="Thoải mái",
                    product_type="BOTTOM",
                ),
                db=db,
            )
        self.assertIsNotNone(res)
        assert res is not None
        self.assertEqual(res.product_type, "BOTTOM")
        self.assertEqual(res.fit_pref, "Thoải mái")
        self.assertEqual(res.recommended_size, "L")
        self.assertIsNotNone(res.bmi)
        self.assertIn("M", res.size_fits)
        self.assertEqual(res.size_fits["M"].fit_level, "tight")

    async def test_put_product_3d_config_persists_jsonb(self):
        unique = uuid.uuid4().hex[:8]
        async with AsyncSession(self.test_engine) as db:
            admin = (
                await db.execute(select(User).where(User.role == "admin").limit(1))
            ).scalar_one_or_none()
            if admin is None:
                admin = User(
                    email=f"admin_3d_{unique}@example.com",
                    hashed_password="x",
                    fullname="Admin 3D",
                    role="admin",
                    is_active=True,
                )
            prod = Product(
                name=f"Sản phẩm 3D Config {unique}",
                slug=f"sp-3d-config-{unique}",
                price=299000,
                status="ACTIVE",
            )
            db.add(prod)
            await db.commit()
            await db.refresh(prod)

            payload = Product3dConfigUpdate(
                glb_url="/models/ao-mau.glb",
                glb_config=GlbConfigPayload(
                    target="ao",
                    ao=GarmentTransformConfig(
                        position=Vector3Config(x=0.02, y=0.05, z=-0.01),
                        scale=Vector3Config(x=1.05, y=1.02, z=1.08),
                        rotation=Vector3Config(x=3.0, y=0.0, z=0.0),
                    ),
                ),
                avatar_pose=AvatarPosePayload(
                    preset="custom",
                    gender="female",
                    shoulder_angle=45.0,
                    elbow_angle=15.0,
                    hip_angle=5.0,
                ),
            )
            updated = await update_product_3d_config(
                product_id=prod.id,
                payload=payload,
                db=db,
                _=admin,
            )

            self.assertEqual(updated.glb_url, "/models/ao-mau.glb")
            self.assertIsNotNone(updated.glb_config)
            self.assertEqual(updated.glb_config["target"], "ao")
            self.assertEqual(updated.glb_config["ao"]["position"]["y"], 0.05)
            self.assertIsNotNone(updated.avatar_pose)
            self.assertEqual(updated.avatar_pose["gender"], "female")
            self.assertEqual(updated.avatar_pose["shoulder_angle"], 45.0)
            self.assertEqual(updated.avatar_pose["elbow_angle"], 15.0)

            await db.delete(updated)
            await db.commit()

    async def test_category_gender_auto_enforced_from_hierarchy(self):
        unique = uuid.uuid4().hex[:8]
        async with AsyncSession(self.test_engine) as db:
            root_women = Category(name="Thời trang Nữ", slug=f"nu-{unique}", status="ACTIVE")
            db.add(root_women)
            await db.flush()
            child_top = Category(
                name="Áo sơ mi",
                slug=f"ao-so-mi-{unique}",
                parent_id=root_women.id,
                status="ACTIVE",
            )
            db.add(child_top)
            await db.flush()
            child_top.parent = root_women
            self.assertEqual(_infer_gender_from_category(child_top), "female")

            admin = (
                await db.execute(select(User).where(User.role == "admin").limit(1))
            ).scalar_one_or_none()
            if admin is None:
                admin = User(
                    email=f"admin_g_{unique}@example.com",
                    hashed_password="x",
                    fullname="Admin G",
                    role="admin",
                    is_active=True,
                )

            prod = Product(
                category_id=child_top.id,
                name=f"Áo Nữ 3D {unique}",
                slug=f"ao-nu-3d-{unique}",
                price=350000,
                status="ACTIVE",
            )
            db.add(prod)
            await db.commit()
            await db.refresh(prod)

            payload = Product3dConfigUpdate(
                glb_url=None,
                glb_config=GlbConfigPayload(
                    target="ao",
                    models_by_color={"Trắng": "/models/ao-mau.glb", "Đen": ""},
                ),
                avatar_pose=AvatarPosePayload(preset="a-pose", gender="male"),
            )
            updated = await update_product_3d_config(
                product_id=prod.id,
                payload=payload,
                db=db,
                _=admin,
            )
            self.assertEqual(updated.category_gender, "female")
            self.assertEqual(updated.avatar_pose["gender"], "female")
            self.assertEqual(updated.glb_url, "/models/ao-mau.glb")
            self.assertEqual(
                updated.glb_config["models_by_color"],
                {"Trắng": "/models/ao-mau.glb"},
            )

            await db.delete(updated)
            await db.delete(child_top)
            await db.delete(root_women)
            await db.commit()

    async def test_size_advice_endpoint_checks_real_product_variants(self):
        unique = uuid.uuid4().hex[:8]
        async with AsyncSession(self.test_engine) as db:
            prod = Product(
                name=f"Áo Thun 1 Size {unique}",
                slug=f"ao-thun-1-size-{unique}",
                price=290000,
                status="ACTIVE",
            )
            db.add(prod)
            await db.flush()
            variant = ProductVariant(
                product_id=prod.id,
                color="Trắng",
                size="M",
                sku=f"SKU-{unique}-M",
                stock=5,
                status="ACTIVE",
            )
            db.add(variant)
            await db.commit()
            await db.refresh(prod)

            try:
                res = await size_advice_endpoint(
                    SizeAdviceRequest(
                        product_id=prod.id,
                        height_cm=155,
                        weight_kg=42,
                        fit_pref="Vừa vặn",
                        product_type="TOP",
                    ),
                    db=db,
                )
                self.assertIsNotNone(res)
                assert res is not None
                self.assertEqual(res.available_sizes, ["M"])
                self.assertEqual(res.recommended_size, "M")
                self.assertFalse(res.recommended_size_exists)
                self.assertIsNotNone(res.ideal_size)
                self.assertNotEqual(res.ideal_size, "M")
                self.assertEqual(res.fit_level, "loose")
            finally:
                await db.delete(prod)
                await db.commit()

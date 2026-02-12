"""Seed admin user and sample students. Run from backend dir: python -m seed"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal, engine
from app.models import User, Student, Subject
from app.database import Base
from app.auth import hash_password

def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == "admin@example.com").first():
            print("Already seeded.")
            return
        admin = User(
            email="admin@example.com",
            hashed_password=hash_password("admin123"),
            full_name="Admin User",
            role="admin",
        )
        db.add(admin)
        teacher = User(
            email="teacher@example.com",
            hashed_password=hash_password("teacher123"),
            full_name="Teacher One",
            role="teacher",
        )
        db.add(teacher)
        db.flush()

        # Seed a couple of demo subjects for the teacher
        math = Subject(name="Mathematics", code="MATH101", teacher_id=teacher.id)
        physics = Subject(name="Physics", code="PHYS101", teacher_id=teacher.id)
        db.add_all([math, physics])
        db.flush()

        # Seed sample students owned by the demo teacher account, attached to subjects
        db.add(
            Student(
                student_id="S0001",
                full_name="Student 1",
                email="student1@example.com",
                teacher_id=teacher.id,
                subject_id=math.id,
            )
        )
        db.add(
            Student(
                student_id="S0002",
                full_name="Student 2",
                email="student2@example.com",
                teacher_id=teacher.id,
                subject_id=physics.id,
            )
        )
        db.add(
            Student(
                student_id="S0003",
                full_name="Student 3",
                email="student3@example.com",
                teacher_id=teacher.id,
                subject_id=None,
            )
        )
        db.commit()
        print("Seeded admin@example.com / admin123, teacher@example.com / teacher123, and 3 students.")
    finally:
        db.close()

if __name__ == "__main__":
    seed()

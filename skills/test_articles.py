#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
RealWorld API 测试脚本
OpenClaw 辅助生成 - 简化版
"""

import requests
import json

BASE_URL = "http://localhost:3000/api"

def print_separator(test_name):
    print(f"\n{'='*60}")
    print(f"测试用例: {test_name}")
    print('='*60)

def main():
    """执行所有测试"""
    print("\n" + "="*60)
    print("RealWorld API 自动化测试")
    print("="*60)
    
    results = []
    
    # TC-001: 获取文章列表
    print_separator("TC-001: 获取文章列表（空数据库）")
    try:
        resp = requests.get(f"{BASE_URL}/articles", timeout=5)
        print(f"状态码: {resp.status_code}")
        print(f"响应: {resp.json()}")
        
        if resp.status_code == 200:
            print("✅ TC-001 通过")
            results.append(True)
        else:
            print("❌ TC-001 失败")
            results.append(False)
    except Exception as e:
        print(f"❌ 测试出错: {e}")
        results.append(False)
    
    # TC-002: 创建文章
    print_separator("TC-002: 正常创建文章")
    data = {
        "article": {
            "title": "测试文章",
            "description": "测试描述",
            "body": "文章内容",
            "tagList": ["test", "demo"]
        }
    }
    try:
        resp = requests.post(f"{BASE_URL}/articles", json=data, timeout=5)
        print(f"状态码: {resp.status_code}")
        print(f"响应: {resp.json()}")
        
        if resp.status_code == 200:
            print("✅ TC-002 通过")
            results.append(True)
        else:
            print(f"⚠️  TC-002 返回 {resp.status_code}")
            results.append(False)
    except Exception as e:
        print(f"❌ 测试出错: {e}")
        results.append(False)
    
    # TC-003: 标题为空（边界值）
    print_separator("TC-003: 标题为空（边界值测试）")
    data = {
        "article": {
            "title": "",
            "description": "测试描述",
            "body": "文章内容"
        }
    }
    try:
        resp = requests.post(f"{BASE_URL}/articles", json=data, timeout=5)
        print(f"状态码: {resp.status_code}")
        print(f"响应: {resp.json()}")
        
        if resp.status_code == 200:
            print("⚠️  TC-003 发现缺陷：标题为空也能创建！")
            results.append(False)  # 这是缺陷
        else:
            print("✅ TC-003 通过（正确拒绝空标题）")
            results.append(True)
    except Exception as e:
        print(f"❌ 测试出错: {e}")
        results.append(False)
    
    # TC-004: 获取不存在的文章
    print_separator("TC-004: 获取不存在的文章")
    try:
        resp = requests.get(f"{BASE_URL}/articles/nonexistent-slug", timeout=5)
        print(f"状态码: {resp.status_code}")
        
        if resp.status_code == 404:
            print("✅ TC-004 通过")
            results.append(True)
        else:
            print(f"⚠️  TC-004 返回 {resp.status_code}")
            results.append(False)
    except Exception as e:
        print(f"❌ 测试出错: {e}")
        results.append(False)
    
    # 统计结果
    print("\n" + "="*60)
    print("测试总结")
    print("="*60)
    passed = sum(results)
    total = len(results)
    print(f"通过: {passed}/{total}")
    print(f"失败/发现缺陷: {total - passed}/{total}")
    
    if passed < total:
        print("\n⚠️  发现缺陷，请查看缺陷报告！")

if __name__ == "__main__":
    main()
